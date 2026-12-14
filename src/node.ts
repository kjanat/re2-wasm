import { readFile } from 'node:fs/promises';
import { RE2 as RE2Implementation } from './re2.js';
import { initializeWasm } from './wasm.js';

const wasmBinary = await readFile(new URL('../wasm/re2.wasm', import.meta.url));
export const RE2 = await initializeWasm(wasmBinary).then(() => RE2Implementation);
export type RE2 = RE2Implementation;
export type { RE2ExecArray, RE2MatchArray } from './re2.js';
