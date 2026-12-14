interface Re2Module {
  readonly HEAPU8: Uint8Array;
  readonly HEAP32: Int32Array;
  UTF8ToString(pointer: number): string;
  _malloc(size: number): number;
  _free(pointer: number): void;
  _re2_compile(source: number, size: number, flags: number): number;
  _re2_delete(pattern: number): void;
  _re2_error(pattern: number): number;
  _re2_group_count(pattern: number): number;
  _re2_group_name(pattern: number, index: number): number;
  _re2_test(pattern: number, input: number, size: number): number;
  _re2_match(
    pattern: number,
    input: number,
    size: number,
    start: number,
    anchored: number,
    captures: number
  ): number;
}

export default function createRe2Module(options?: {
  wasmBinary?: Uint8Array;
  instantiateWasm?: (
    imports: WebAssembly.Imports,
    receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
  ) => WebAssembly.Exports;
}): Promise<Re2Module>;
