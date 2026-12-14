import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RE2 } from '@kjanat/re2-wasm';

test('reports UTF-16 indexes and preserves captures after astral characters', () => {
  const re = new RE2('(?<letter>a)(?<optional>b)?', 'gu');
  const input = '😀a😀ab';
  const first = re.exec(input);
  assert.equal(first.index, 2);
  assert.equal(first.groups.letter, 'a');
  assert.equal(first[2], undefined);
  assert.equal(re.lastIndex, 3);
  const second = re.exec(input);
  assert.equal(second.index, 5);
  assert.equal(second.groups.optional, 'b');
  assert.equal(re.lastIndex, 7);
  assert.equal(re.exec(input), null);
  assert.equal(re.lastIndex, 0);
});

test('advances by a Unicode code point after zero-width matches', () => {
  const input = '😀a';
  const re = new RE2('(?:)', 'gu');
  assert.deepEqual(input.match(re), ['', '', '']);
  assert.deepEqual([...input.matchAll(re)].map(match => match.index), [0, 2, 3]);
  assert.equal(input.replace(re, '|'), '|😀|a|');
  assert.deepEqual(input.split(re), ['😀', 'a']);
});

test('refreshes the cached input when another pattern uses the module', () => {
  const re = new RE2('(?<letter>a)', 'gu');
  const other = new RE2('z', 'u');
  const input = '😀a a';
  assert.equal(re.exec(input).index, 2);
  assert.equal(other.test('z'.repeat(128 * 1024)), true);
  assert.equal(re.exec(input).index, 4);
  assert.equal(input.replace(re, () => (other.test('z') ? 'b' : 'x')), '😀b b');
});

test('handles invalid and out-of-range sticky lastIndex values', () => {
  const re = new RE2('a', 'uy');
  re.lastIndex = 100;
  assert.equal(re.test('a'), false);
  assert.equal(re.lastIndex, 0);
  re.lastIndex = -1;
  assert.equal(re.test('a'), true);
  re.lastIndex = 1;
  assert.equal(re.exec('ba').index, 1);
});

test('direct and string replacement share RE2 captures and UTF-16 offsets', () => {
  const input = '😀a ab';
  const re = new RE2(/(?<letter>a)(b)?/gu);
  const callback = (match, letter, suffix, offset) => `${offset}:${match}`;
  for (const replace of [value => re.replace(input, value), value => input.replace(re, value)]) {
    assert.equal(replace('$<letter>-$2'), '😀a- a-b');
    assert.equal(replace(callback), '😀2:a 4:ab');
    assert.equal(re.lastIndex, 0);
  }
});

test('sticky replacement shares lastIndex across both entry points', () => {
  const re = new RE2('a', 'uy');
  const input = '😀a a';
  re.lastIndex = 2;
  assert.equal(re.replace(input, 'b'), '😀b a');
  assert.equal(re.lastIndex, 3);
  assert.equal(input.replace(re, 'c'), input);
  assert.equal(re.lastIndex, 0);
});

test('reports exact indices for repeated text, astral input and unmatched groups', () => {
  const match = new RE2('😀a(?<version>a)(?<optional>b)?', 'du').exec('😀aa');
  assert.deepEqual([...match.indices], [[0, 4], [3, 4], undefined]);
  assert.deepEqual(match.indices.groups.version, [3, 4]);
  assert.equal(match.indices.groups.optional, undefined);
  assert.equal(new RE2('a', 'u').exec('a').indices, undefined);
});

test('accepts a precompiled WebAssembly module', async () => {
  const { readFile } = await import('node:fs/promises');
  const { initializeRE2 } = await import('@kjanat/re2-wasm/module');
  const file = new URL(import.meta.resolve('@kjanat/re2-wasm/re2.wasm'));
  const RE2 = await initializeRE2(await WebAssembly.compile(await readFile(file)));
  assert.deepEqual(new RE2('(?<version>a)', 'du').exec('a').indices.groups.version, [0, 1]);
});
