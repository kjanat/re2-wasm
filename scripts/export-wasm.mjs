import { readFile, writeFile } from 'node:fs/promises';

const [, , loaderPath, wasmPath] = process.argv;
const loader = await readFile(loaderPath, 'utf8');
// Emscripten's SINGLE_FILE link removes the sidecar after embedding its bytes.
const payload = /base64Decode\(\s*["'](AGFzbQ[A-Za-z0-9+/=]+)["']\s*\)/.exec(loader)?.[1];
if (!payload) throw new Error('The Emscripten loader has no embedded WASM payload');

const bytes = Buffer.from(payload, 'base64');
if (!WebAssembly.validate(bytes)) throw new Error('The embedded WASM payload is invalid');
await writeFile(wasmPath, bytes);
