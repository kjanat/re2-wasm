import assert from 'node:assert/strict';
import { RE2 } from '@kjanat/re2-wasm';

const iterations = 100_000;
const rounds = 9;
const cases = [
  ['eight captures', '(a)(b)(c)(d)(e)(f)(g)(h)', 'abcdefgh', 'h'],
  ['named version', '😀a(?<version>a)(b)?', '😀aa', 'a'],
];

console.log(`${process.version} · ${process.arch} · median ns/exec over ${rounds} × ${iterations} matches`);
for (const [name, source, input, expected] of cases) {
  for (const flags of ['u', 'du']) {
    const pattern = new RE2(source, flags);
    const reference = new RegExp(source, flags).exec(input);
    const match = pattern.exec(input);
    const group = reference.lastIndexOf(expected);
    assert.equal(match[group], expected);
    assert.deepEqual(match.indices?.[group], reference.indices?.[group]);

    function sample() {
      let hits = 0;
      const start = performance.now();
      for (let i = 0; i < iterations; i++) {
        if (pattern.exec(input)[group] === expected) hits++;
      }
      const elapsed = performance.now() - start;
      assert.equal(hits, iterations);
      return elapsed * 1e6 / iterations;
    }

    sample();
    const times = Array.from({ length: rounds }, sample).sort((a, b) => a - b);
    console.log(name, flags, Math.round(times[Math.floor(rounds / 2)]));
  }
}
