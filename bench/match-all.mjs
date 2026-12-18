import assert from 'node:assert/strict';
import { RE2 } from '@kjanat/re2-wasm';

const iterations = 10_000;
const rounds = 5;
const re = new RE2(String.raw`\b(?:npm|pnpm|yarn|bun)\b[^\n;&|]*?\srun(?:-script)?\s+`, 'gu');

const runtime = process.versions.bun ? `Bun ${process.versions.bun}` : `Node ${process.version}`;
console.log(`${runtime} · ${process.arch} · median ns/scan over ${rounds} × ${iterations} scans`);
for (const [name, input, expected] of [
  ['miss', 'echo building', 0],
  ['hits', 'npm run build && bun run test', 2],
]) {
  function sample() {
    let hits = 0;
    const start = performance.now();
    for (let i = 0; i < iterations; i++) {
      for (const match of input.matchAll(re)) hits++;
    }
    const elapsed = performance.now() - start;
    assert.equal(hits, iterations * expected);
    return elapsed * 1e6 / iterations;
  }

  sample();
  const times = Array.from({ length: rounds }, sample).sort((a, b) => a - b);
  console.log(name, Math.round(times[Math.floor(rounds / 2)]));
}
