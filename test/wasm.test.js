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

test('an explicit module cannot replace the default engine', async () => {
  const { initializeRE2 } = await import('@kjanat/re2-wasm/module');
  const other = await WebAssembly.compile(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0));
  await assert.rejects(initializeRE2(other), /different module/);
  assert.ok(new RE2('x', 'u').test('x'));
});

test('matchAll reuses one compiled program across hits and misses', t => {
  // WrappedRE2 registers each successfully compiled pointer for deletion once.
  const register = t.mock.method(FinalizationRegistry.prototype, 'register');
  const re = new RE2('a', 'gu');
  const compilations = () => register.mock.calls.filter(
    ({ arguments: [target] }) => target instanceof re.wrapper.constructor
  ).length;
  assert.equal(compilations(), 1);
  for (let i = 0; i < 3; i++) {
    assert.equal([...'bbb'.matchAll(re)].length, 0);
    assert.equal([...'aba'.matchAll(re)].length, 2);
  }
  assert.equal(compilations(), 1);
});

test('matchAll snapshots lastIndex and keeps interleaved cursors independent', () => {
  const re = new RE2('(?<letter>a)(b)?', 'dgu');
  re.lastIndex = 1;
  const left = 'a😀ab a'.matchAll(re);
  re.lastIndex = 0;
  const right = 'aa'.matchAll(re);
  re.lastIndex = 42;

  const first = left.next().value;
  assert.equal(first.index, 3);
  assert.equal(right.next().value.index, 0);
  const second = left.next().value;
  assert.equal(second.index, 6);
  assert.equal(second[2], undefined);
  assert.equal(second.indices[2], undefined);
  assert.equal(right.next().value.index, 1);
  assert.equal(left.next().done, true);
  assert.equal(right.next().done, true);
  assert.equal(first.groups.letter, 'a');
  assert.equal(first[2], 'b');
  assert.deepEqual(first.indices.groups.letter, [3, 4]);
  assert.deepEqual(first.indices[2], [4, 5]);
  assert.equal(re.lastIndex, 42);
});

test('direct matchAll respects sticky and non-global flags', () => {
  const re = new RE2('a', 'uy');
  re.lastIndex = 1;
  assert.deepEqual([...re[Symbol.matchAll]('baa')].map(m => m.index), [1]);
  assert.deepEqual([...re[Symbol.matchAll]('aba')], []);
  assert.equal(re.lastIndex, 1);
});

test('matchAll coerces input before reading lastIndex like native RegExp', () => {
  function scan(Pattern) {
    const re = new Pattern('a', 'gu');
    const events = [];
    const iterator = re[Symbol.matchAll]({
      [Symbol.toPrimitive](hint) {
        events.push(hint);
        re.lastIndex = {
          valueOf() {
            events.push('lastIndex');
            return 1;
          },
        };
        return 'aa';
      },
    });
    const beforeNext = [...events];
    re.lastIndex = 0;
    return { beforeNext, indices: [...iterator].map(match => match.index), events };
  }

  assert.deepEqual(scan(RE2), scan(RegExp));
});

test('matchAll survives exec growing the shared input buffer like native RegExp', () => {
  function scan(Pattern) {
    const re = new Pattern('(?<letter>a)(b)?', 'dgu');
    const iterator = '😀ab😀a'.matchAll(re);
    const first = iterator.next().value;
    const intervening = re.exec('z'.repeat(512 * 1024) + 'a');
    const afterExec = re.lastIndex;
    const second = iterator.next().value;
    const done = iterator.next().done;

    // Read retained results only after both calls have reused the match scratch.
    function describe(match) {
      return {
        index: match.index,
        captures: [...match],
        letter: match.groups.letter,
        indices: [...match.indices],
        letterIndex: match.indices.groups.letter,
      };
    }
    return {
      matches: [first, intervening, second].map(describe),
      afterExec,
      done,
      lastIndex: re.lastIndex,
    };
  }

  assert.deepEqual(scan(RE2), scan(RegExp));
});
