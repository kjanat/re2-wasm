import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { initializeRE2 } from '@kjanat/re2-wasm/module';

test('failed initialization is retryable and successful initialization binds one module', async () => {
  const file = new URL(import.meta.resolve('@kjanat/re2-wasm/re2.wasm'));
  const bytes = await readFile(file);
  const module = await WebAssembly.compile(bytes);
  const other = await WebAssembly.compile(bytes);
  const empty = await WebAssembly.compile(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0));

  await assert.rejects(initializeRE2(empty));
  const first = initializeRE2(module);
  const concurrent = initializeRE2(module);
  await assert.rejects(initializeRE2(other), /different module/);
  const RE2 = await first;
  assert.equal(await concurrent, RE2);
  assert.equal(await initializeRE2(module), RE2);
  await assert.rejects(initializeRE2(other), /different module/);

  const match = new RE2('(?<version>a)', 'du').exec('a');
  assert.deepEqual(match.indices.groups.version, [0, 1]);
});
