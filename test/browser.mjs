import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const consumerDir = process.env.RE2_TEST_ROOT ?? fileURLToPath(new URL('.', import.meta.url));
const packageDir = process.env.RE2_TEST_ROOT
  ? resolve(consumerDir, 'node_modules/@kjanat/re2-wasm')
  : resolve(consumerDir, '..');
const packageJson = JSON.parse(await readFile(resolve(packageDir, 'package.json'), 'utf8'));
const entry = new URL(packageJson.exports['.'].import.default, 'http://localhost/').pathname;

const pages = new Map([
  ['/', ['text/html', `<script type="importmap">${JSON.stringify({ imports: { [packageJson.name]: entry } })}</script>`]],
  ['/worker.js', ['text/javascript', `
    import { RE2 } from ${JSON.stringify(entry)};
    const match = new RE2('(?<letter>a)', 'u').exec('😀a');
    postMessage([match.index, match.groups.letter]);
  `]],
]);
const wasmPath = new URL(packageJson.exports['./re2.wasm'], 'http://localhost/').pathname;
const wasm = await readFile(resolve(packageDir, '.' + wasmPath));
pages.set(wasmPath, ['application/wasm', wasm]);
const dist = resolve(packageDir, 'build/dist');
for (const name of await readdir(dist)) {
  if (name.endsWith('.js')) {
    const script = await readFile(resolve(dist, name));
    assert.ok(script.length < wasm.length, 'The loader must ship without embedded WASM');
    pages.set('/build/dist/' + name, ['text/javascript', script]);
  }
}

test('imports the package in Chromium and a module worker', { timeout: 30_000 }, async t => {
  assert.ok(WebAssembly.validate(wasm), 'The standalone WASM artifact must be usable');

  const { page, url } = await serve(t, pages);
  await page.goto(url);
  const [wasmResponse, matches] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith(wasmPath) && response.ok()),
    page.evaluate(async () => {
      const { RE2 } = await import('@kjanat/re2-wasm');
      return [...'😀a a'.matchAll(new RE2('(?<letter>a)', 'gu'))].map(
        match => [match.index, match.groups.letter]
      );
    }),
  ]);
  assert.deepEqual(matches, [[2, 'a'], [4, 'a']]);
  assert.deepEqual(await wasmResponse.body(), wasm);

  const workerMatch = await page.evaluate(() => new Promise((resolve, reject) => {
    const worker = new Worker('/worker.js', { type: 'module' });
    worker.onmessage = event => resolve(event.data);
    worker.onerror = event => reject(new Error(event.message || 'Module worker failed'));
  }));
  assert.deepEqual(workerMatch, [2, 'a']);
});

test('loads the emitted Vite bundle and WASM asset in Chromium', { timeout: 30_000 }, async t => {
  const { output } = await build({
    root: consumerDir,
    configFile: false,
    build: {
      write: false,
      target: 'esnext',
      rolldownOptions: {
        input: resolve(consumerDir, 'consumer.mjs'),
        preserveEntrySignatures: 'strict',
      },
    },
  });
  const files = new Map([['/', ['text/html', '<!doctype html>']]]);
  for (const file of output) {
    if (file.type === 'chunk') files.set('/' + file.fileName, ['text/javascript', file.code]);
    else if (file.fileName.endsWith('.wasm')) files.set('/' + file.fileName, ['application/wasm', file.source]);
  }
  const entry = output.find(file => file.type === 'chunk' && file.isEntry);
  const assets = output.filter(file => file.fileName.endsWith('.wasm'));
  assert.equal(assets.length, 1);
  assert.deepEqual(Buffer.from(assets[0].source), wasm);
  const { page, url } = await serve(t, files);
  await page.goto(url);
  const letter = await page.evaluate(async path => (await import(path)).letter, '/' + entry.fileName);
  assert.equal(letter, 'a');
});

async function serve(t, pages) {
  const server = createServer((req, res) => {
    const page = pages.get(req.url);
    if (!page) {
      res.writeHead(404).end();
      return;
    }
    const [type, body] = page;
    res.writeHead(200, { 'Content-Type': type }).end(body);
  });
  server.listen(0, '127.0.0.1');
  let browser;
  t.after(async () => {
    try {
      await browser?.close();
    } finally {
      const closed = new Promise(resolve => server.close(resolve));
      server.closeAllConnections();
      await closed;
    }
  });
  await once(server, 'listening');

  browser = await chromium.launch();
  const page = await browser.newPage();
  return { page, url: `http://127.0.0.1:${server.address().port}` };
}
