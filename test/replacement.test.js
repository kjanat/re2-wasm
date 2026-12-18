import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RE2 } from '@kjanat/re2-wasm';

const cases = [
  {
    source: 'TAG',
    input: '😀TAG and TAG!',
    replacements: [
      '${{ inputs.tag }}', '$', '$x', '$0', '$1', '$01', '$99', '$$', '$&',
      "$`|$&|$'", '$$$&', '$<tag>', '$<tag$&>', '$x$&$',
    ],
  },
  {
    source: '(a)(b)?',
    input: 'a ab',
    replacements: ['$00', '$01', '$02', '$03', '$10', '$20', '$30', '$99', '$1:$2:$3', '$<missing>'],
  },
  {
    source: '(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)',
    input: 'abcdefghij abcdefghij',
    replacements: ['$10', '$11', '$100', '$99', '$09'],
  },
  {
    source: '(?<letter>a)(?<suffix>b)?',
    input: 'a ab',
    replacements: [
      '$<letter>:$<suffix>', '$<missing>', '$<constructor>', '$<>',
      '$<letter', '$<unclosed$1', '$<suffix>-$2-$&',
    ],
  },
];

for (const flags of ['u', 'gu']) {
  for (const { source, input, replacements } of cases) {
    test(`replacement strings match native /${source}/${flags}`, () => {
      const native = new RegExp(source, flags);
      const re = new RE2(source, flags);
      for (const replacement of replacements) {
        const expected = input.replace(native, replacement);
        assert.equal(input.replace(re, replacement), expected, replacement);
        assert.equal(re.replace(input, replacement), expected, replacement);
      }
    });
  }
}
