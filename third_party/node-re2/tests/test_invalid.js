import unit from 'heya-unit';
import { RE2 } from '@kjanat/re2-wasm';


// tests

unit.add(import.meta, [

	function test_inval(t) {
		"use strict";

		var threw;

		// Backreferences
		threw = false;
		try {
			new RE2(/(a)\1/u);
		} catch (e) {
			threw = true;
			eval(t.TEST("e instanceof SyntaxError"));
			eval(t.TEST("e.message.endsWith('invalid escape sequence: \\\\1')"));
		}
		t.test(threw);

		// Lookahead assertions

		// Positive
		threw = false;
		try {
			new RE2(/a(?=b)/u);
		} catch (e) {
			threw = true;
			eval(t.TEST("e instanceof SyntaxError"));
			eval(t.TEST("e.message.endsWith('invalid perl operator: (?=')"));
		}
		t.test(threw);

		// Negative
		threw = false;
		try {
			new RE2(/a(?!b)/u);
		} catch (e) {
			threw = true;
			eval(t.TEST("e instanceof SyntaxError"));
			eval(t.TEST("e.message.endsWith('invalid perl operator: (?!')"));
		}
		t.test(threw);
	},
]);
