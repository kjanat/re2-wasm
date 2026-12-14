import { initializeRE2 } from './module.js';
import wasm from './re2.wasm';

export const RE2 = await initializeRE2(wasm);
