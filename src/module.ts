import { RE2 } from './re2.js';
import { initializeWasm } from './wasm.js';

export async function initializeRE2(module: WebAssembly.Module): Promise<typeof RE2> {
  await initializeWasm(module);
  return RE2;
}

export type { RE2, RE2ExecArray, RE2MatchArray } from './re2.js';
