import assert from "node:assert/strict";
import { test } from "node:test";
import { betweenLetters } from "../src/analysis/reading-contexts.mts";

test("limits context lookups to readings within reach of punctuation", (t) => {
	const pairs = new Map([
		["月", new Map([["。", "before"]])],
		["。", new Map([["月", "after"]])],
	]);
	const lookup = t.mock.method(pairs, "get");
	const run = "山".repeat(5000);
	const text = `${run}月夕空。月。春月${run}`;
	const matches = betweenLetters(text, 1, 2, pairs, undefined, "punctuation");
	assert.deepEqual(
		Array.from(matches, (h) => [h.at.start, h.context, h.form]),
		[
			[5001, "before", "夕空"],
			[5004, "after", ""],
			[5005, "before", ""],
			[5006, "after", "春"],
		],
	);
	assert(lookup.mock.callCount() <= 6);
});
