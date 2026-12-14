import { resolve } from 'node:path';
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/browser.ts', 'src/node.ts', 'src/module.ts'],
  alias: { '../wasm/re2.mjs': resolve('build/wasm/re2.mjs') },
  outDir: 'build/dist',
  target: 'es2022',
  fixedExtension: false,
  dts: { generator: 'tsrs' },
  sourcemap: true,
  copy: ['build/wasm/re2.wasm', 'build/wasm/LICENSE-*'],
});
