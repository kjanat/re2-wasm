import { resolve } from 'node:path';
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/browser.ts', 'src/node.ts', 'src/module.ts', 'src/workerd.ts'],
  alias: { '../wasm/re2.mjs': resolve('build/wasm/re2.mjs') },
  deps: { neverBundle: ['./re2.wasm'] },
  outDir: 'build/dist',
  target: 'es2022',
  fixedExtension: false,
  dts: { generator: 'tsrs' },
  sourcemap: true,
  copy: ['build/wasm/re2.wasm', 'build/wasm/LICENSE-*'],
});
