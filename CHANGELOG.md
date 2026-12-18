# Changelog

## [Unreleased]

## [1.7.1] - 2026-12-18

* `matchAll` now reuses the compiled RE2 program, reducing memory use and speeding up repeated scans. Each iterator keeps its own position and leaves the original expression’s `lastIndex` unchanged. ([#26](https://github.com/kjanat/re2-wasm/pull/26))
* `replace` now preserves missing numbered references and literal dollar signs in text such as `${{ inputs.tag }}`. Numbered and named references follow JavaScript replacement rules. ([#25](https://github.com/kjanat/re2-wasm/issues/25))
* `matchAll` now converts the input to a string before reading `lastIndex`, matching native `RegExp` when conversion changes the starting position.

## [1.7.0] - 2026-12-14

* Import `RE2` directly from `@kjanat/re2-wasm` in Cloudflare Workers. Wrangler and the Cloudflare Vite plugin select the bundled WebAssembly module automatically.

## [1.6.0] - 2026-12-14

* Initialize RE2 with a precompiled WebAssembly module via `@kjanat/re2-wasm/module` in runtimes such as Cloudflare Workers.
* Use the `d` flag to get exact UTF-16 offsets for numbered and named captures, including repeated text.

## [1.5.0] - 2026-12-14

* Export the standalone binary as `@kjanat/re2-wasm/re2.wasm` and bundle the shared JavaScript loader with tsdown.
* Resolve the WASM binary from the installed package when bundling Node.js applications with esbuild.
* Regenerate a missing WASM binary on incremental builds before packing.

## [1.4.0] - 2026-12-14

* Ship one standalone WASM binary. Browsers fetch it, and Node.js and Bun load the same file from the installed package.
* Configure Beepboop to move these notes into a dated section when it prepares a release.

## [1.3.0] - 2026-12-14

* Updated the build and release workflows to `setup-emsdk@v16` and Emscripten 7.0.5. ([#9](https://github.com/kjanat/re2-wasm/pull/9))

## [1.2.0] - 2026-12-14

* Added support for browsers and module workers while retaining Node.js and Bun support. ([#8](https://github.com/kjanat/re2-wasm/pull/8))
* Embedded the WASM in the JavaScript loader and continued shipping the standalone WASM file.

## [1.1.2] - 2026-12-14

* Allowed bundlers to drop unused RE2 imports and WASM initialization. ([#7](https://github.com/kjanat/re2-wasm/pull/7))

## 1.1.1

* The npm package now includes `CHANGELOG.md` with the release history of this fork and the original Google package.
* Updated the [README examples](https://github.com/kjanat/re2-wasm/pull/6) to use `const` and standalone ES module imports. The examples show how to handle unsupported patterns and compare captures with JavaScript’s `RegExp`.
* Switched npm releases to trusted publishing with GitHub Actions OIDC. The release workflow no longer requests an npm token.

## [1.1.0](https://www.npmjs.com/package/@kjanat/re2-wasm/v/1.1.0) (2026-12-14)

`kjanat` published `@kjanat/re2-wasm` on npm for the first time. The last npm release of the original [`re2-wasm`](https://www.npmjs.com/package/re2-wasm) package was 1.0.2.

### Migrating from `re2-wasm`

* Use Node.js 22 or newer and import `{ RE2 }` from `@kjanat/re2-wasm`. The package ships as an ES module and initializes WebAssembly once during import. Construction and matching remain synchronous. ([#4](https://github.com/kjanat/re2-wasm/pull/4))

### WebAssembly and matching

* Included upstream’s [support for `String.prototype.matchAll()`](https://github.com/google/re2-wasm/commit/f8dfe27716747914585482f6b70f353b2f2507ce).
* Reused the UTF-8 input buffer across matches so repeated calls on the same string avoid encoding and copying it again. ([#1](https://github.com/kjanat/re2-wasm/pull/1))
* Corrected UTF-16 match offsets after characters such as emoji. Zero-width matches now advance by a full Unicode code point.
* Fixed sticky matching with invalid or out-of-range `lastIndex` values.
* Replaced the Makefile and RE2 submodule with a CMake build that pins RE2 and Abseil. The npm package includes the compiled WebAssembly module.

---

## Earlier npm releases of `re2-wasm`

### [1.0.2](https://www.github.com/google/re2-wasm/compare/v1.0.1...v1.0.2) (2021-09-14)


### Bug Fixes

* Don't generate unhandled exception and rejection handlers ([47df5f5](https://www.github.com/google/re2-wasm/commit/47df5f581089c4f9210188f54374b2285446936b))

### [1.0.1](https://www.github.com/google/re2-wasm/compare/v1.0.0...v1.0.1) (2021-02-11)


### Bug Fixes

* Use correct package name in README ([7aed127](https://www.github.com/google/re2-wasm/commit/7aed12756162a005b75c63e115ce1a78098c2a10))

## 1.0.0 (2021-02-05)


### Features

* initial release ([65d7c80](https://www.github.com/google/re2-wasm/commit/65d7c805511af0d95e3252bb7933020cbe7b0d12))

[Unreleased]: https://github.com/kjanat/re2-wasm/compare/v1.7.1...HEAD
[1.7.1]: https://github.com/kjanat/re2-wasm/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/kjanat/re2-wasm/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/kjanat/re2-wasm/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/kjanat/re2-wasm/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/kjanat/re2-wasm/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/kjanat/re2-wasm/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/kjanat/re2-wasm/compare/v1.1.2...v1.2.0
[1.1.2]: https://github.com/kjanat/re2-wasm/compare/v1.1.1...v1.1.2
