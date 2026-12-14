/*    Copyright 2021 Google LLC
 *
 *   Licensed under the Apache License, Version 2.0 (the "License");
 *   you may not use this file except in compliance with the License.
 *   You may obtain a copy of the License at
 *
 *       http://www.apache.org/licenses/LICENSE-2.0

 *   Unless required by applicable law or agreed to in writing, software
 *   distributed under the License is distributed on an "AS IS" BASIS,
 *   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *   See the License for the specific language governing permissions and
 *   limitations under the License.
 */

import createRe2Module from '../wasm/re2.mjs';

let wasm: Awaited<ReturnType<typeof createRe2Module>>;
let initialization: { module?: WebAssembly.Module; ready: Promise<void> } | undefined;

export function initializeWasm(
  { wasmBinary, module }: { wasmBinary?: Uint8Array; module?: WebAssembly.Module } = {}
): Promise<void> {
  if (initialization) {
    if (module && module !== initialization.module) {
      return Promise.reject(new Error('RE2 is already initializing or initialized with a different module'));
    }
    return initialization.ready;
  }

  const ready = createRe2Module(module
    ? {
        instantiateWasm(imports, receive) {
          const instance = new WebAssembly.Instance(module, imports);
          receive(instance, module);
          return instance.exports;
        },
      }
    : { wasmBinary }
  ).then(instance => {
    wasm = instance;
  }).catch(error => {
    initialization = undefined;
    throw error;
  });
  initialization = { module, ready };
  return ready;
}

const encoder = new TextEncoder();
const finalizers = new FinalizationRegistry<number>(pointer => {
  wasm._re2_delete(pointer);
});

export interface InternalMatchResult {
  match: string;
  index: number;
  groups: (string | undefined)[];
  indices?: ([number, number] | undefined)[];
}

function allocate(size: number): number {
  const pointer = wasm._malloc(size);
  if (!pointer) throw new RangeError('Could not allocate RE2 WebAssembly memory');
  return pointer;
}

/** One input slot per instance of the WASM module, shared by all regexes. */
class InputBuffer {
  pointer = 0;
  size = 0;
  private capacity = 0;
  private value: string | undefined;
  private offsets?: Uint32Array;

  load(value: string): void {
    if (this.value === value) return;
    const bytes = encoder.encode(value);
    if (bytes.length > this.capacity || !this.pointer) {
      const capacity = Math.max(64, bytes.length);
      const pointer = allocate(capacity);
      wasm._free(this.pointer);
      this.pointer = pointer;
      this.capacity = capacity;
    }
    wasm.HEAPU8.set(bytes, this.pointer);
    this.size = bytes.length;
    this.offsets = undefined;
    if (this.size !== value.length) {
      const offsets = new Uint32Array(value.length + 1);
      let unit = 0;
      for (let byte = 0; byte < bytes.length;) {
        const lead = bytes[byte];
        offsets[unit++] = byte;
        if (lead >= 0xf0) offsets[unit++] = byte;
        byte += lead < 0x80 ? 1 : lead < 0xe0 ? 2 : lead < 0xf0 ? 3 : 4;
      }
      offsets[unit] = bytes.length;
      this.offsets = offsets;
    }
    this.value = value;
  }

  byteOffset(index: number): number {
    return this.offsets?.[index] ?? index;
  }

  stringIndex(byte: number): number {
    const offsets = this.offsets;
    if (!offsets) return byte;
    let left = 0;
    let right = offsets.length;
    while (left < right) {
      const middle = left + Math.floor((right - left) / 2);
      if (offsets[middle] < byte) left = middle + 1;
      else right = middle;
    }
    return left;
  }
}

const inputBuffer = new InputBuffer();

export class WrappedRE2 {
  private readonly pointer: number;
  readonly groupCount: number;

  constructor(
    readonly pattern: string,
    ignoreCase: boolean,
    dotAll: boolean
  ) {
    const bytes = encoder.encode(pattern);
    const source = allocate(Math.max(1, bytes.length));
    try {
      wasm.HEAPU8.set(bytes, source);
      this.pointer = wasm._re2_compile(source, bytes.length, +ignoreCase | (+dotAll << 1));
    } finally {
      wasm._free(source);
    }
    const error = wasm._re2_error(this.pointer);
    if (error) {
      const message = wasm.UTF8ToString(error);
      wasm._re2_delete(this.pointer);
      throw new SyntaxError(message);
    }
    this.groupCount = wasm._re2_group_count(this.pointer);
    finalizers.register(this, this.pointer);
  }

  groupName(index: number): string | undefined {
    const name = wasm._re2_group_name(this.pointer, index);
    return name ? wasm.UTF8ToString(name) : undefined;
  }

  test(input: string): boolean {
    inputBuffer.load(input);
    return !!wasm._re2_test(this.pointer, inputBuffer.pointer, inputBuffer.size);
  }

  match(
    input: string,
    start: number,
    captures: boolean,
    sticky = false,
    withIndices = false
  ): InternalMatchResult {
    const miss = { match: '', index: -1, groups: [] };
    if (start > input.length) return miss;
    inputBuffer.load(input);
    const offset = wasm._re2_match(
      this.pointer,
      inputBuffer.pointer,
      inputBuffer.size,
      inputBuffer.byteOffset(start),
      +sticky,
      +captures
    );
    if (!offset) return miss;

    const heap = wasm.HEAP32;
    const base = offset >>> 2;
    const index = inputBuffer.stringIndex(heap[base]);
    const end = inputBuffer.stringIndex(heap[base + 1]);
    const groups: (string | undefined)[] = [];
    const spans: InternalMatchResult['indices'] = withIndices ? [[index, end]] : undefined;
    if (captures) {
      for (let i = 1; i <= this.groupCount; i++) {
        const first = heap[base + 2 * i];
        const last = heap[base + 2 * i + 1];
        if (first < 0) {
          groups.push(undefined);
          spans?.push(undefined);
          continue;
        }
        const from = inputBuffer.stringIndex(first);
        const to = inputBuffer.stringIndex(last);
        groups.push(input.slice(from, to));
        spans?.push([from, to]);
      }
    }
    return { match: input.slice(index, end), index, groups, indices: spans };
  }
}
