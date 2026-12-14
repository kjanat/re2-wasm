import { initializeRE2 } from '@kjanat/re2-wasm/module';
import wasm from '@kjanat/re2-wasm/re2.wasm';

const RE2 = await initializeRE2(wasm);

export default {
  test() {
    const match = new RE2('😀a(?<version>a)(?<optional>b)?', 'du').exec('😀aa');
    const [start, end] = match.indices.groups.version;
    if (start !== 3 || end !== 4 || match.indices.groups.optional !== undefined) {
      throw new Error('Unexpected Worker capture offsets');
    }
  },
};
