import { RE2, type RE2ExecArray, type RE2MatchArray } from '@kjanat/re2-wasm';
import { initializeRE2 } from '@kjanat/re2-wasm/module';

async function versionSpan(module: WebAssembly.Module): Promise<[number, number] | undefined> {
  const Engine = await initializeRE2(module);
  return new Engine('(?<version>a)', 'du').exec('aa')?.indices?.groups?.version;
}

const pattern = new RE2('x', 'gu');
const result: RE2ExecArray | null = pattern.exec('xx');
const matches: RE2MatchArray | null = pattern.match('xx');
const replaced: string = 'xx'.replace(pattern, 'a');

// @ts-expect-error The ESM-only package has no require entry point.
import commonjs = require('@kjanat/re2-wasm');
