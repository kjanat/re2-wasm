import unit from 'heya-unit';
import { RE2 } from '@kjanat/re2-wasm';


// tests

unit.add(import.meta, [
	function test_prototype(t) {
		"use strict";

		// Can't easily modify the prototype in TypeScript
		//eval(t.TEST("RE2.prototype.source === '(?:)'"));
		eval(t.TEST("RE2.prototype.flags  === ''"));
		eval(t.TEST("RE2.prototype.global === undefined"));
		eval(t.TEST("RE2.prototype.ignoreCase === undefined"));
		eval(t.TEST("RE2.prototype.multiline  === undefined"));
		eval(t.TEST("RE2.prototype.sticky     === undefined"));
		eval(t.TEST("RE2.prototype.lastIndex  === undefined"));
	}
]);
