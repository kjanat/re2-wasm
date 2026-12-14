import { readFile } from 'node:fs/promises';
import { RE2 as RE2Implementation } from './re2.js';
import { initializeWasm } from './wasm.js';

const binary = import.meta.resolve('@kjanat/re2-wasm/re2.wasm');
const wasmBinary = await readFile(new URL(binary));
export const RE2 = await initializeWasm({ wasmBinary }).then(() => RE2Implementation);
export type RE2 = RE2Implementation;
export type { RE2ExecArray, RE2MatchArray } from './re2.js';
