import { RE2 as RE2Implementation } from './re2.js';
import { initializeWasm } from './wasm.js';

export const RE2 = await initializeWasm().then(() => RE2Implementation);
export type RE2 = RE2Implementation;
export type { RE2ExecArray, RE2MatchArray } from './re2.js';
