import { readFile } from 'node:fs/promises';
import { RE2 as RE2Implementation } from './re2.js';
import { initializeWasm } from './wasm.js';

const manifest = import.meta.resolve('@kjanat/re2-wasm/package.json');
const wasmBinary = await readFile(new URL('./build/wasm/re2.wasm', manifest));
export const RE2 = await initializeWasm(wasmBinary).then(() => RE2Implementation);
export type RE2 = RE2Implementation;
export type { RE2ExecArray, RE2MatchArray } from './re2.js';
