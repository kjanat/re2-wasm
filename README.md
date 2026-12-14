# @kjanat/re2-wasm [![NPM Version](https://img.shields.io/npm/v/@kjanat/re2-wasm?logo=npm&labelColor=CB3837&color=black)](https://npm.im/@kjanat/re2-wasm)

**This is not an officially supported Google product.**

This README is modified from the node-re2 README, licensed under The "New" BSD License

This project provides bindings for [RE2](https://github.com/google/re2):
fast, safe alternative to backtracking regular expression engines written by [Russ Cox](http://swtch.com/~rsc/).
To learn more about RE2, start with an overview
[Regular Expression Matching in the Wild](http://swtch.com/~rsc/regexp/regexp3.html). More resources can be found
at his [Implementing Regular Expressions](http://swtch.com/~rsc/regexp/) page.

`RE2`'s regular expression language is almost a superset of what is provided by `RegExp`
(see [Syntax](https://github.com/google/re2/wiki/Syntax)),
but it lacks two features: backreferences and lookahead assertions. See below for more details.

`RE2` object emulates standard `RegExp` making it a practical drop-in replacement in most cases.
`RE2` is extended to provide `String`-based regular expression methods as well. To help to convert
`RegExp` objects to `RE2` its constructor can take `RegExp` directly honoring all properties.

## Why use re2-wasm?

The built-in Node.js regular expression engine can run in exponential time with a special combination:
 - A vulnerable regular expression
 - "Evil input"

This can lead to what is known as a [Regular Expression Denial of Service (ReDoS)](https://www.owasp.org/index.php/Regular_expression_Denial_of_Service_-_ReDoS).
To tell if your regular expressions are vulnerable, you might try the one of these projects:
 - [rxxr2](http://www.cs.bham.ac.uk/~hxt/research/rxxr2/)
 - [safe-regex](https://github.com/substack/safe-regex)

However, neither project is perfect.

re2-wasm can protect your Node.js application from ReDoS.
re2-wasm makes vulnerable regular expression patterns safe by evaluating them in `RE2` instead of the built-in Node.js regex engine.

## Performance

Benchmarked on Linux x64 with Node.js 26.15.0 and Bun 1.4.5. Package versions were
`@kjanat/re2-wasm` 1.1.2, Google's `re2-wasm` 1.0.2, `re2js` 2.10.0, and native
`re2` 1.27.2. The native addon failed to load on Bun because it needed a V8
symbol unavailable in that runtime.

### Dynamic patterns from JSON

Each timed pass parsed a Renovate JSON config containing two regex patterns.
One finds npm plugin references and the other finds WebAssembly plugin URLs
in settings for the dprint code formatter. The benchmark compiled both patterns
for each input file and extracted the same 20 plugin names and versions across
`dprint.jsonc`, `configs/dprint.biome.json`, `configs/dprint.exec.json`, and
`configs/dprint.remote.json` (6,469 bytes total).
[Renovate config](https://github.com/kjanat/kjanat/blob/246a535474c88372a768d15b4cb349ec532a75c9/configs/renovate/dprint-plugins.json)

The table reports medians from 15 processes per engine and runtime. Timing
starts after module imports and file reads. Warm passes parse the JSON and
compile the patterns again.

| Engine | Node first pass (ms) | Node warm (ms) | Bun first pass (ms) | Bun warm (ms) |
| --- | ---: | ---: | ---: | ---: |
| `@kjanat/re2-wasm` | 7.86 | 1.07 | 6.71 | 0.983 |
| Google `re2-wasm` | 57.8 | 12.7 | 55.8 | 8.56 |
| `re2js` | 11.8 | 1.22 | 13.4 | 1.01 |
| Native `re2` | 1.42 | 0.411 | — | — |
| Built-in `RegExp` | 0.408 | 0.020 | 0.264 | 0.011 |

### Precompiled patterns

Each cell shows **Node / Bun**. The search rows use `error-[0-9]{3}` with half
the strings matching. The successful match and near miss rows use `^(a+)+$`.
The near miss changes the last `a` to `!`. The final row times a full global
scan of a 63 KiB string with 100 captures. Values are warmed-up medians.

| Workload | `@kjanat/re2-wasm` | Google `re2-wasm` | `re2js` | Native `re2` | Built-in `RegExp` |
| --- | ---: | ---: | ---: | ---: | ---: |
| 32-byte search, µs | 0.215 / 0.179 | 1.92 / 1.66 | 0.310 / 0.304 | 0.963 / — | 0.028 / 0.018 |
| 16 KiB search, µs | 32.0 / 32.3 | 174 / 121 | 133 / 96.4 | 7.39 / — | 1.58 / 0.640 |
| 1 MiB successful match, ms | 2.33 / 7.23 | 14.6 / 10.4 | 7.79 / 6.22 | 1.85 / — | 0.596 / 0.300 |
| 16-character successful match, µs | 0.114 / 0.163 | 1.79 / 1.80 | 0.209 / 0.179 | 0.110 / — | 0.034 / 0.025 |
| 16-character near miss, µs | 0.081 / 0.148 | 1.34 / 1.31 | 0.171 / 0.165 | 0.100 / — | 193 / 176 |
| 100 captures from 63 KiB, ms | 0.292 / 0.184 | 123 / 82.5 | 0.683 / 0.732 | 0.213 / — | 0.032 / 0.018 |

The largest gain over Google's package was in the final row. The binding
reuses the uploaded UTF-8 bytes across calls that search the same string.

## Standard features

`RE2` object can be created just like `RegExp`:

* [`new RE2(pattern[, flags])`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp)

Supported properties:

* [`re2.lastIndex`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/lastIndex)
* [`re2.global`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/global)
* [`re2.ignoreCase`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/ignoreCase)
* [`re2.multiline`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/multiline)
* [`re2.unicode`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/unicode)
  * `RE2` engine always works in the Unicode mode. See details below.
* [`re2.sticky`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky)
* [`re2.source`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/source)
* [`re2.flags`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/flags)

Supported methods:

* [`re2.exec(str)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/exec)
* [`re2.test(str)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/test)
* [`re2.toString()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/toString)

The following well-known symbol-based methods are supported (see [Symbols](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol)):

* [`re2[Symbol.match](str)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/match)
* [`re2[Symbol.matchAll](str)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/matchAll)
* [`re2[Symbol.search](str)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/search)
* [`re2[Symbol.replace](str, newSubStr|function)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/replace)
* [`re2[Symbol.split](str[, limit])`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/split)

You can pass an `RE2` instance directly to string methods.

```js
import { RE2 } from '@kjanat/re2-wasm';

const re = new RE2('1', 'u');
'213'.match(re);        // ['1', index: 1, input: '213']
'213'.search(re);       // 1
'213'.replace(re, '+'); // '2+3'
'213'.split(re);        // ['2', '3']
```

[Named groups](https://tc39.github.io/proposal-regexp-named-groups/) are supported.

## Extensions

### Shortcut construction

The constructor accepts a `RegExp` or another `RE2` instance.

```js
import { RE2 } from '@kjanat/re2-wasm';

const original = new RE2(/ab*/igu);
const copy = new RE2(original);
copy.test('ABB'); // true
```

### `String` methods

Standard `String` defines four more methods that can use regular expressions. `RE2` provides them as methods
exchanging positions of a string, and a regular expression:

* `re2.match(str)`
  * See [`str.match(regexp)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/match)
* `re2.replace(str, newSubStr|function)`
  * See [`str.replace(regexp, newSubStr|function)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace)
* `re2.search(str)`
  * See [`str.search(regexp)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/search)
* `re2.split(str[, limit])`
  * See [`str.split(regexp[, limit])`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/split)

### Property: `internalSource`

Starting 1.8.0 property `source` emulates the same property of `RegExp`, meaning that it can be used to create an identical `RE2` or `RegExp` instance. Sometimes, for troubleshooting purposes, a user wants to inspect a `RE2` translated source. It is available as a read-only property called `internalSource`.

### Unicode Mode

The `RE2` engine only works in Unicode mode, so the `RE2` class must always be constructed with the `u` flag to enable unicode mode.

## How to install

Installation:

```
npm install @kjanat/re2-wasm
```

## How to use

The package runs in modern browsers, module workers, Cloudflare Workers,
Node.js 22 or newer, and Bun. All entry points share one WebAssembly binary.
In a browser, resolve the npm import with a bundler or an import map and serve
the WASM asset with `Content-Type: application/wasm`. Vite emits the asset
automatically in production builds.

For Node.js ESM bundles, mark `@kjanat/re2-wasm` as external and install it
as a production dependency. Node then loads the JavaScript and WASM from
the same installed package.

```sh
npx esbuild app.js --bundle --platform=node --format=esm --external:@kjanat/re2-wasm --outfile=dist/app.mjs
```

If you inline the JavaScript, deploy the exact package artifact used to
build the bundle. The inlined loader still resolves the WASM at runtime.
Upgrading or rolling back the installed package independently can leave
the loader with a missing export or an incompatible binary.

If your build needs the binary itself, resolve the public asset export in
Node.js or Bun. This works without initializing RE2.

```js
const wasmURL = new URL(import.meta.resolve('@kjanat/re2-wasm/re2.wasm'));
```

The ES module loads WebAssembly once during import. As soon as the import
resolves, you can construct expressions and use them synchronously with
`test()`, `exec()`, and string methods such as `replace()`. To defer the
startup cost until first use, call `await import('@kjanat/re2-wasm')`.

```js
import { RE2 } from '@kjanat/re2-wasm';

const pattern = new RE2('a(b*)', 'u');
const match = pattern.exec('abbc');
console.log(match[0]); // 'abb' (full match)
console.log(match[1]); // 'bb' (first capture)

// Add the i flag to ignore case.
const ignoreCase = new RE2('a(b*)', 'iu');
console.log(pattern.exec('aBbC')[0]);    // 'a'
console.log(ignoreCase.exec('aBbC')[0]); // 'aBb'

// Both forms preserve the flags of the original RegExp.
const fromRegExp = new RE2(new RegExp('a(b*)', 'iu'));
const fromLiteral = new RE2(/a(b*)/iu);
console.log(fromRegExp.exec('aBbC')[1]);  // 'Bb'
console.log(fromLiteral.exec('aBbC')[1]); // 'Bb'

console.log(new RE2('ab*', 'u').exec('abba')[0]); // 'abb'
```

## Limitations (things RE2 does not support)

`RE2` consciously avoids any regular expression features that require worst-case exponential time to evaluate.
These features are essentially those that describe a Context-Free Language (CFL) rather than a Regular Expression,
and are extensions to the traditional regular expression language because some people don't know when enough is enough.

The most noteworthy missing features are backreferences and lookahead assertions.
If your application uses these features, you should continue to use `RegExp`.
But since these features are fundamentally vulnerable to
[ReDoS](https://www.owasp.org/index.php/Regular_expression_Denial_of_Service_-_ReDoS),
you should strongly consider replacing them.

The constructor throws a `SyntaxError` for unsupported patterns. When a user
supplies the pattern, catch that error and ask them to revise it.

```js
import { RE2 } from '@kjanat/re2-wasm';

const pattern = 'abc(?=def)';
try {
  const re = new RE2(pattern, 'u');
  console.log(re.test('abcdef'));
} catch (error) {
  if (!(error instanceof SyntaxError)) throw error;
  console.log('Invalid or unsupported pattern');
}
```

In addition to these missing features, `RE2` also behaves somewhat differently from the built-in regular expression engine in corner cases.

### Backreferences

`RE2` doesn't support backreferences, which are numbered references to previously
matched groups, like so: `\1`, `\2`, and so on. Example of backrefrences:

```js
/(cat|dog)\1/.test("catcat"); // true
/(cat|dog)\1/.test("dogdog"); // true
/(cat|dog)\1/.test("catdog"); // false
/(cat|dog)\1/.test("dogcat"); // false
```

### Lookahead assertions

`RE2` doesn't support lookahead assertions, which are ways to allow a matching dependent on subsequent contents.

```js
/abc(?=def)/; // match abc only if it is followed by def
/abc(?!def)/; // match abc only if it is not followed by def
```

### Mismatched behavior

`RE2` and the built-in regex engines disagree a bit. Before you switch to `RE2`, verify that your regular expressions continue to work as expected. They should do so in the vast majority of cases.

Here is an example of a case where they may not:

```js
import { RE2 } from '@kjanat/re2-wasm';

const pattern = '(?:(a)|(b)|(c))+';
const input = 'abc';
const native = new RegExp(pattern, 'u');
const re2 = new RE2(pattern, 'u');

console.log([...native.exec(input)]); // ['abc', undefined, undefined, 'c']
console.log([...re2.exec(input)]);    // ['abc', 'a', 'b', 'c']
```

### Unicode

`RE2` only works in the Unicode mode. The `u` flag must be passed to the `RE2` constructor.

## License

Apache 2.0

## Building from source

Use Node.js 22 or newer, CMake 3.24 or newer, Ninja, and the Emscripten
version pinned in [CI](.github/workflows/test.yml). Activate the SDK before
running these commands:

```sh
npm install --ignore-scripts
npm run build
npm test
npm pack
```

CMake fetches the pinned RE2 and Abseil releases and builds an optimized
WebAssembly module. The npm tarball includes the compiled module and
its licenses. The package is ESM-only and installs without a compiler.

The binding reuses one UTF-8 input buffer across calls in the same
module instance. Repeated `exec()` calls against the same file reuse the
uploaded bytes, and capture offsets are converted back to JavaScript's
UTF-16 indexing.

### Cloudflare Workers

Use the regular package import with Wrangler or the Cloudflare Vite plugin.
Both select the `workerd` entry point, which instantiates the bundled
WebAssembly module without fetching or compiling it at runtime.

```js
import { RE2 } from '@kjanat/re2-wasm';

const pattern = new RE2('(?<version>[0-9]+)', 'du');

export default {
  fetch(request) {
    const match = pattern.exec(new URL(request.url).pathname);
    return Response.json(match?.groups?.version ?? null);
  },
};
```

### Explicit initialization

If your runtime supplies a precompiled `WebAssembly.Module` and you want to
control initialization, pass it to the separate `/module` entry point.

```js
import { initializeRE2 } from '@kjanat/re2-wasm/module';
import wasm from '@kjanat/re2-wasm/re2.wasm';

const RE2 = await initializeRE2(wasm);
```

Each loaded copy of the library shares one engine. Concurrent and later
calls with the same `WebAssembly.Module` object return the same constructor.
A different module is rejected, even if it was compiled from identical bytes.
If initialization fails, you can retry with a valid module. Use the
`/module` entry point on its own when supplying a binary. The default entry
point starts its own initialization on import and cannot be replaced.

### Capture indices

The `d` flag adds UTF-16 start and end offsets to each `exec()` result.
The end offset is exclusive. Unmatched groups have an undefined span.

```js
const input = '😀aa';
const match = new RE2('😀a(?<version>a)', 'du').exec(input);
const [start, end] = match.indices.groups.version; // [3, 4]
const updated = input.slice(0, start) + 'b' + input.slice(end); // '😀ab'
```

After building, run `npm run bench` to compare repeated matches with and
without `d`. The benchmark reports median nanoseconds per call for eight
numbered captures and for a named capture after an emoji. Compilation and
warm-up are excluded.
