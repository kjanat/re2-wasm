import { RE2 } from '@kjanat/re2-wasm';

const match = new RE2('(?<letter>a)', 'u').exec('😀a');
if (match?.index !== 2 || match.groups.letter !== 'a') {
  throw new Error('Unexpected RE2 match in bundled consumer');
}
export const letter = match.groups.letter;
