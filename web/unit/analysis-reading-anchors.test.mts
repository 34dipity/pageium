import assert from "node:assert/strict";
import { test } from "node:test";

test("pairs unique anchors in order without crossing a reordered passage", async () => {
	const api = await import("../src/analysis/reading-anchors.mts").catch(
		() => null,
	);
	assert(api);
	const { reading, alignedGaps } = api;
	const page = reading("😀春夏は\u3099X校正です");
	assert.equal(page.units.length, 9);
	assert.deepEqual(page.units[3], { start: 4, end: 6, value: "ば" });
	assert.deepEqual(alignedGaps(page, reading("😀春 夏ば\n甲乙校正です")), {
		matched: 8,
		crossed: 0,
		gaps: [{ start: 4, end: 5, otherStart: 4, otherEnd: 6 }],
	});
	const align = (a: string, b: string) => alignedGaps(reading(a), reading(b));
	assert.deepEqual(align("abcdXefghijkl", "abcdefghijk l"), {
		matched: 12,
		crossed: 0,
		gaps: [{ start: 4, end: 5, otherStart: 4, otherEnd: 4 }],
	});
	assert.deepEqual(align("abcdefghij", "a\u200bbcd\t efghij"), {
		matched: 10,
		crossed: 0,
		gaps: [],
	});
	assert.deepEqual(align("aaaaaXbbbbb", "aaaaaQbbbbb"), {
		matched: 0,
		crossed: 0,
		gaps: [],
	});
	assert.deepEqual(align("abcXdefg", "abcYdefg").gaps, []);
	assert.deepEqual(align("abcdXefgh", "abcdQefghYabcd").gaps, []);
	assert.deepEqual(align("0000XabcdYefghZ9999", "0000QefghRabcdS9999"), {
		matched: 8,
		crossed: 2,
		gaps: [],
	});
	assert.deepEqual(align("abcdXefgh", "efghQabcd"), {
		matched: 0,
		crossed: 2,
		gaps: [],
	});
	assert.deepEqual(align("あいうえお", "あいうえいうえお").gaps, []);
	assert.deepEqual(align("", ""), { matched: 0, crossed: 0, gaps: [] });
});
