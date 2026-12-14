import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { initializeRE2 } from '@kjanat/re2-wasm/module';

test('initializes RE2 from a precompiled module', async () => {
  const file = new URL(import.meta.resolve('@kjanat/re2-wasm/re2.wasm'));
  const RE2 = await initializeRE2(await WebAssembly.compile(await readFile(file)));
  const match = new RE2('(?<version>a)', 'du').exec('a');
  assert.deepEqual(match.indices.groups.version, [0, 1]);
});
