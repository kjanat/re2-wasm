/*    Copyright 2021 Google LLC
 *
 *   Licensed under the Apache License, Version 2.0 (the "License");
 *   you may not use this file except in compliance with the License.
 *   You may obtain a copy of the License at
 *
 *       http://www.apache.org/licenses/LICENSE-2.0

 *   Unless required by applicable law or agreed to in writing, software
 *   distributed under the License is distributed on an "AS IS" BASIS,
 *   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *   See the License for the specific language governing permissions and
 *   limitations under the License.
 */

import { WrappedRE2, type InternalMatchResult } from './wasm.js';

export interface RE2ExecArray extends Array<string | undefined> {
  index: number;
  input: string;
  indices?: ([number, number] | undefined)[] & {
    groups?: Record<string, [number, number] | undefined>;
  };
  groups?: {
    [key: string]: string;
  };
}

export interface RE2MatchArray extends Array<string | undefined> {
  indices?: RE2ExecArray['indices'];
  index?: number;
  input?: string;
  groups?: {
    [key: string]: string;
  };
}

const ALPHA_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const HEX = '0123456789ABCDEF';

function advanceIndex(input: string, index: number): number {
  return index + ((input.codePointAt(index) ?? 0) > 0xffff ? 2 : 1);
}

function isHexadecimal(char: string): boolean {
  return HEX.indexOf(char.toUpperCase()) !== -1;
}

/**
 * Translate a string from Node RegExp syntax RE2 syntax. The algorithm is
 * translated from
 * https://github.com/uhop/node-re2/blob/master/lib/new.cc#L21-L142
 * @param pattern
 * @param multiline
 */
function translateRegExp(pattern: string, multiline: boolean): string {
  const result: string[] = [];
  if (pattern === '') {
    return '(?:)';
  } else if (multiline) {
    result.push('(?m)');
  }
  for (let i = 0; i < pattern.length; ) {
    if (pattern[i] === '\\') {
      if (i + 1 < pattern.length) {
        switch (pattern[i + 1]) {
          case '\\':
            // Consume "\\", output "\\"
            result.push('\\\\');
            i += 2;
            break;
          case 'c':
            if (i + 2 < pattern.length) {
              const alphaIndex = ALPHA_UPPER.indexOf(pattern[i + 2]) + 1;
              if (alphaIndex >= 0) {
                // Consume "\c[upper case character]", output "\x[hex digit][hex digit]"
                result.push(
                  '\\x',
                  HEX[Math.floor(alphaIndex / 16)],
                  HEX[alphaIndex % 16]
                );
                i += 3;
                break;
              }
            }
            // Consume "\c", output "\c"
            result.push('\\c');
            i += 2;
            break;
          case 'u':
            if (i + 2 < pattern.length) {
              const ch2 = pattern[i + 2];
              if (isHexadecimal(ch2)) {
                // Consume "\u[hex digit]", output "\x{[hex digit]"
                result.push('\\x{');
                result.push(ch2);
                i += 3;
                // Consume and output up to 3 more hex digits
                for (
                  let j = 0;
                  j < 3 && i < pattern.length && isHexadecimal(pattern[i]);
                  i++, j++
                ) {
                  result.push(pattern[i]);
                }
                // Output "}"
                result.push('}');
                break;
              } else if (ch2 === '{') {
                // Consume "\u" followed by "{", output "\x"
                // The default case handles the subsequent characters
                result.push('\\x');
                i += 2;
                break;
              }
            }
            // Consume and output "\u"
            result.push('\\u');
            i += 2;
            break;
          default:
            // Consume and output "\[char]"
            result.push('\\', pattern[i + 1]);
            i += 2;
        }
        continue;
      }
    } else if (pattern[i] === '/') {
      // Consume "/"" and output "\/"
      // An existing "\/" would have been handled by the above default case
      result.push('\\/');
      i += 1;
      continue;
    } else if (pattern.substring(i, i + 3) === '(?<') {
      if (pattern[i + 3] !== '=' && pattern[i + 3] !== '!') {
        // Consume "(?<" and output "(?P<"
        result.push('(?P<');
        i += 3;
        continue;
      }
    }
    // Consume and output the next character
    result.push(pattern[i]);
    i += 1;
  }
  return result.join('');
}

/**
 * Escape a RegExp pattern by ensuring that any instance of "/" in the string
 * is preceded by an odd number of backslashes.
 * @param pattern
 */
function escapeRegExp(pattern: string): string {
  return pattern.replace(/(^|[^\\])((?:\\\\)*)\//g, '$1$2\\/');
}

/* This class should implement the RegExp interface, but it can't because of
 * https://github.com/microsoft/TypeScript/issues/42307 */
export class RE2 {
  private _hasIndices = false;
  private _global = false;
  private _ignoreCase = false;
  private _multiline = false;
  private _dotAll = false;
  private _unicode = false;
  private _sticky = false;
  lastIndex = 0;

  private pattern = '(?:)';
  private wrapper: WrappedRE2;

  private namedGroups: Record<string, number> = Object.create(null);

  constructor(pattern: string | RegExp | RE2, flags?: string) {
    if (typeof pattern !== 'string') {
      if (pattern instanceof RegExp || pattern instanceof RE2) {
        flags = flags ?? pattern.flags;
        pattern = pattern.source;
      } else {
        if (pattern === undefined) {
          pattern = '(?:)';
        } else {
          pattern = pattern + '';
        }
      }
    }
    if (pattern === '') {
      pattern = '(?:)';
    }
    pattern = escapeRegExp(pattern);
    flags = flags ?? '';
    for (const flag of flags) {
      switch (flag) {
        case 'd':
          this._hasIndices = true;
          break;
        case 'g':
          this._global = true;
          break;
        case 'i':
          this._ignoreCase = true;
          break;
        case 'm':
          this._multiline = true;
          break;
        case 's':
          this._dotAll = true;
          break;
        case 'u':
          this._unicode = true;
          break;
        case 'y':
          this._sticky = true;
          break;
      }
    }
    if (!this._unicode) {
      throw new Error(
        'RE2 only works in unicode mode. The "u" flag must be passed when constructing a RE2 instance'
      );
    }
    this.pattern = pattern;
    try {
      this.wrapper = new WrappedRE2(
        translateRegExp(pattern, this._multiline),
        this._ignoreCase,
        this._dotAll
      );
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      throw new SyntaxError(
        `Invalid regular expression: /${pattern}/${flags}: ${error.message}`
      );
    }
    for (let index = 1; index <= this.wrapper.groupCount; index++) {
      const name = this.wrapper.groupName(index);
      if (name === undefined) continue;
      if (name in this.namedGroups) {
        throw new SyntaxError(
          `Invalid regular expression: /${pattern}/${flags}: Duplicate capture group name`
        );
      }
      this.namedGroups[name] = index;
    }
  }

  get source() {
    return this.pattern;
  }
  get internalSource() {
    return this.wrapper.pattern;
  }
  get flags() {
    return (
      (this._hasIndices ? 'd' : '') +
      (this._global ? 'g' : '') +
      (this._ignoreCase ? 'i' : '') +
      (this._multiline ? 'm' : '') +
      (this._dotAll ? 's' : '') +
      (this._unicode ? 'u' : '') +
      (this._sticky ? 'y' : '')
    );
  }
  get hasIndices() {
    return this._hasIndices;
  }
  get global() {
    return this._global;
  }
  get ignoreCase() {
    return this._ignoreCase;
  }
  get multiline() {
    return this._multiline;
  }
  get dotAll() {
    return this._dotAll;
  }
  get unicode() {
    return this._unicode;
  }
  get sticky() {
    return this._sticky;
  }
  toString() {
    return `/${this.pattern}/${this.flags}`;
  }

  private getMaybeStickyIndex(): number {
    return this._global || this._sticky
      ? Math.max(0, Math.trunc(+this.lastIndex) || 0)
      : 0;
  }

  private maybeUpdateLastIndex(match: InternalMatchResult): void {
    if (this._global || this._sticky) {
      this.lastIndex = match.index < 0 ? 0 : match.index + match.match.length;
    }
  }

  private getNamedGroups(match: InternalMatchResult): {[name: string]: string} {
    const groups: {[name: string]: string} = {};
    for (const groupName in this.namedGroups) {
      const groupNum = this.namedGroups[groupName];
      if (match.groups[groupNum - 1] !== undefined) {
        groups[groupName] = match.groups[groupNum - 1]!;
      }
    }
    return groups;
  }

  exec(input: string): RE2ExecArray | null {
    if (typeof input !== 'string') {
      input = input + '';
    }
    const match = this.matchWithCaptures(input, this.getMaybeStickyIndex());
    this.maybeUpdateLastIndex(match);
    return match.index < 0 ? null : this.toExecArray(input, match);
  }

  private matchWithCaptures(input: string, startIndex: number): InternalMatchResult {
    return this.wrapper.match(input, startIndex, true, this._sticky, this._hasIndices);
  }

  private toExecArray(input: string, match: InternalMatchResult): RE2ExecArray {
    const result: RE2ExecArray = [match.match, ...match.groups] as RE2ExecArray;
    result.index = match.index;
    result.input = input;
    const groups = this.getNamedGroups(match);
    if (Object.keys(groups).length > 0) {
      result.groups = groups;
    }
    if (match.indices) {
      result.indices = match.indices;
      for (const name in this.namedGroups) {
        const named = result.indices.groups ??= Object.create(null);
        named[name] = match.indices[this.namedGroups[name]];
      }
    }
    return result;
  }

  test(input: string): boolean {
    if (typeof input !== 'string') {
      input = input + '';
    }
    if (!this._global && !this._sticky) return this.wrapper.test(input);
    const match = this.wrapper.match(
      input, this.getMaybeStickyIndex(), false, this._sticky
    );
    this.maybeUpdateLastIndex(match);
    return match.index >= 0;
  }
  compile(): this {
    // This method is deprecated on RegExp, so it is intentionally not implemented here
    throw new Error(
      'Deprecated RegExp method compile is not implemented in RE2.'
    );
  }
  [Symbol.match](input: string): RE2MatchArray | null {
    if (typeof input !== 'string') {
      input = input + '';
    }
    if (this._global) {
      const result: string[] = [];
      this.lastIndex = 0;
      let nextIndex = 0;
      for (;;) {
        const match = this.wrapper.match(input, nextIndex, false, this._sticky);
        if (match.index < 0) break;
        result.push(match.match);
        nextIndex = match.match.length
          ? match.index + match.match.length
          : advanceIndex(input, match.index);
      }
      return result.length === 0 ? null : result;
    } else {
      return this.exec(input);
    }
  }

  match(input: string): RE2MatchArray | null {
    return this[Symbol.match](input);
  }

  [Symbol.matchAll](input: string): Generator<RE2MatchArray> {
    // Input coercion can change lastIndex. Snapshot it before the first next().
    const text = `${input}`;
    return this.iterateMatches(text, this.getMaybeStickyIndex());
  }

  private *iterateMatches(input: string, nextIndex: number): Generator<RE2MatchArray> {
    for (;;) {
      const match = this.matchWithCaptures(input, nextIndex);
      if (match.index < 0) return;
      yield this.toExecArray(input, match);
      if (!this._global) return;
      nextIndex = match.match.length
        ? match.index + match.match.length
        : advanceIndex(input, match.index);
    }
  }

  /**
   * Outputs the replacement for the matched part of the string
   * @param input
   * @param match
   * @param replacer
   */
  private replaceMatch(
    input: string,
    match: InternalMatchResult,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    replacer: string | ((substring: string, ...args: any[]) => string)
  ): string {
    if (typeof replacer === 'string') {
      // Bound searches for '>' so repeated unterminated '$<' stays linear.
      const lastNamedEnd = replacer.includes('$<') && Object.keys(this.namedGroups).length
        ? replacer.lastIndexOf('>')
        : -1;
      let result = '';
      for (let i = 0; i < replacer.length; i++) {
        if (replacer[i] === '$') {
          switch (replacer[i + 1]) {
            case '$':
              result += '$';
              i++;
              break;
            case '&':
              result += match.match;
              i++;
              break;
            case '`':
              result += input.substring(0, match.index);
              i++;
              break;
            case "'":
              result += input.substring(match.index + match.match.length);
              i++;
              break;
            case '<': {
              if (i >= lastNamedEnd) {
                result += '$';
                break;
              }
              const end = replacer.indexOf('>', i + 2);
              const name = replacer.slice(i + 2, end);
              const group = this.namedGroups[name];
              if (group !== undefined) result += match.groups[group - 1] ?? '';
              i = end;
              break;
            }
            default: {
              const first = replacer[i + 1];
              const second = replacer[i + 2];
              if (first >= '0' && first <= '9') {
                // Prefer $nn (including $01), then try $n and leave the next digit literal.
                if (second >= '0' && second <= '9') {
                  const pair = Number(first + second);
                  if (pair > 0 && pair <= match.groups.length) {
                    result += match.groups[pair - 1] ?? '';
                    i += 2;
                    break;
                  }
                }
                const group = Number(first);
                if (group > 0 && group <= match.groups.length) {
                  result += match.groups[group - 1] ?? '';
                  i++;
                  break;
                }
              }
              result += '$';
            }
          }
        } else {
          result += replacer[i];
        }
      }
      return result;
    } else {
      return replacer(
        match.match,
        ...match.groups,
        match.index,
        input,
        this.getNamedGroups(match)
      );
    }
  }

  [Symbol.replace](
    input: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    replacer: string | ((substring: string, ...args: any[]) => string)
  ): string {
    if (typeof input !== 'string') {
      input = input + '';
    }
    if (typeof replacer !== 'function') {
      replacer = replacer + '';
    }
    if (this._global) {
      let result = '';
      let consumed = 0;
      let nextIndex = 0;
      this.lastIndex = 0;
      for (;;) {
        const match = this.wrapper.match(input, nextIndex, true, this._sticky);
        if (match.index < 0) break;
        result += input.slice(consumed, match.index) + this.replaceMatch(input, match, replacer);
        consumed = match.index + match.match.length;
        nextIndex = match.match.length ? consumed : advanceIndex(input, match.index);
      }
      this.lastIndex = 0;
      return result + input.slice(consumed);
    } else {
      const startIndex = this.getMaybeStickyIndex();
      const match = this.wrapper.match(input, startIndex, true, this._sticky);
      this.maybeUpdateLastIndex(match);
      if (match.index >= 0) {
        return (
          input.substring(0, match.index) +
          this.replaceMatch(input, match, replacer) +
          input.substring(match.index + match.match.length)
        );
      } else {
        return input;
      }
    }
  }
  replace(
    input: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    replacer: string | ((substring: string, ...args: any[]) => string)
  ): string {
    return this[Symbol.replace](input, replacer);
  }
  [Symbol.search](input: string): number {
    if (typeof input !== 'string') {
      input = input + '';
    }
    return this.wrapper.match(input, 0, false, this._sticky).index;
  }
  search(input: string): number {
    return this[Symbol.search](input);
  }
  [Symbol.split](input: string, limit?: number): (string | undefined)[] {
    if (typeof input !== 'string') {
      input = input + '';
    }
    const output: (string | undefined)[] = [];
    const max = limit === undefined ? 0xffffffff : limit >>> 0;
    if (!max) return output;
    if (!input.length) return this.wrapper.test(input) ? output : [input];
    let consumed = 0;
    let nextIndex = 0;
    while (nextIndex < input.length) {
      const match = this.wrapper.match(input, nextIndex, true);
      if (match.index < 0 || match.index === input.length) break;
      const end = match.index + match.match.length;
      if (end === consumed) {
        nextIndex = advanceIndex(input, match.index);
        continue;
      }
      output.push(input.slice(consumed, match.index));
      for (const group of match.groups) {
        if (output.length === max) break;
        output.push(group);
      }
      if (output.length === max) return output;
      consumed = end;
      nextIndex = end;
    }
    output.push(input.slice(consumed));
    return output;
  }
  split(input: string, limit?: number): (string | undefined)[] {
    return this[Symbol.split](input, limit);
  }
}
