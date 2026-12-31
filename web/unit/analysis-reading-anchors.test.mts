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

test("counts uncovered graphemes on each side of an ordered comparison", async () => {
	const { reading, coverage } = await import(
		"../src/analysis/reading-anchors.mts"
	);
	assert.equal(typeof coverage, "function");
	const compare = (a: string, b: string) => coverage(reading(a), reading(b));
	const found = compare(
		"🍃 甲乙丙丁か\u3099 \n 末本文終端字尾",
		"甲乙丙丁本文終端",
	);
	assert.equal(found.crossed, 0);
	assert.deepEqual(found.page, {
		units: 13,
		matched: 8,
		gaps: [
			{ position: "start", start: 0, end: 2, units: 1 },
			{ position: "middle", start: 7, end: 13, units: 2 },
			{ position: "end", start: 17, end: 19, units: 2 },
		],
	});
	assert.deepEqual(found.reading, { units: 8, matched: 8, gaps: [] });
	const overlap = compare("abcde", "abcdbcde");
	assert.equal(overlap.page.matched, 5);
	assert.equal(overlap.reading.matched, 8);
	const swapped = compare("abcdXefgh", "efghYabcd");
	assert.equal(swapped.crossed, 2);
	assert.deepEqual(swapped.page.gaps, [
		{ position: "whole", start: 0, end: 9, units: 9 },
	]);
	assert.equal(compare("aaaaa", "aaaaa").page.matched, 0);
	assert.deepEqual(compare("  ", "a").page, { units: 0, matched: 0, gaps: [] });
});

test("measures recovered context on both sides without deciding a tie", async () => {
	const { coverage, reading } = await import(
		"../src/analysis/reading-anchors.mts"
	);
	const page = reading("LINK01234567X89abcd");
	const other = reading("01234567Y89abcdLINK");
	const strict = coverage(page, other);
	assert.equal(strict.crossed, 9);
	assert.equal(strict.page.matched, 0);
	assert.deepEqual(strict, coverage(page, other, "strict"));
	const pass = coverage(page, other, "longest");
	assert.equal(pass.crossed, 9);
	assert.equal(pass.recovered, 8);
	assert.equal(pass.page.matched, 14);
	assert.equal(pass.reading.matched, 14);
	assert.deepEqual(
		pass.page.gaps.map((g) => [g.start, g.end]),
		[
			[0, 4],
			[12, 13],
		],
	);
	assert.deepEqual(
		pass.reading.gaps.map((g) => [g.start, g.end]),
		[
			[8, 9],
			[15, 19],
		],
	);
	assert.equal(coverage(page, page, "longest").recovered, 0);
	const tie = coverage(
		reading("abcde0fghij"),
		reading("fghij1abcde"),
		"longest",
	);
	assert.equal(tie.page.matched, 0);
	assert.equal(tie.recovered, 0);
});

test("blocks suggestions across a discarded match on either side", async () => {
	const { reading, alignedGaps } = await import(
		"../src/analysis/reading-anchors.mts"
	);
	const a = reading("01234567X89abcdYefghijLINK");
	const b = reading("01234567LINK89abcdZefghij");
	const normal = alignedGaps(a, b);
	assert.equal(normal.gaps.length, 0);
	assert.deepEqual(alignedGaps(a, b, "strict"), normal);
	const forward = alignedGaps(a, b, "longest");
	assert.equal(forward.matched, 20);
	assert.equal(forward.crossed, 7);
	assert.equal(forward.recovered, 6);
	assert.deepEqual(forward.gaps, [
		{ start: 15, end: 16, otherStart: 18, otherEnd: 19 },
	]);
	const reverse = alignedGaps(b, a, "longest");
	assert.deepEqual(reverse.gaps, [
		{ start: 18, end: 19, otherStart: 15, otherEnd: 16 },
	]);
	assert.equal(reverse.matched, forward.matched);
	assert.deepEqual(
		alignedGaps(reading("abcdXefgh"), reading("efghQabcd"), "longest"),
		{ matched: 0, crossed: 2, recovered: 0, gaps: [] },
	);
});
