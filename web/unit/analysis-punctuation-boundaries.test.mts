import assert from "node:assert/strict";
import { test } from "node:test";

test("requires one punctuation mark and one Japanese letter beside a reading", async () => {
	const mod = await import("../src/analysis/reading-boundaries.mts").catch(
		() => null,
	);
	assert(mod);
	const { readingBoundary, matchesBoundary } = mod;
	assert.equal(readingBoundary.schema.default, "letters");
	assert(readingBoundary.accepts("punctuation"));
	assert(!readingBoundary.accepts("both"));
	for (const letter of ["は", "か\u3099", "ｶﾞ", "𠮷", "本\u{E0100}"]) {
		assert(matchesBoundary(letter, "木", "letters"));
		assert(!matchesBoundary(letter, "木", "punctuation"));
		for (const mark of [
			"、",
			"。",
			"」",
			")",
			"（",
			"・",
			"…",
			"，",
			"?",
			"\u{10100}",
		]) {
			assert(matchesBoundary(mark, letter, "punctuation"));
			assert(matchesBoundary(letter, mark, "punctuation"));
			assert(!matchesBoundary(mark, letter, "letters"));
			assert(!matchesBoundary(letter, mark, "letters"));
			assert(!matchesBoundary(mark, "。", "punctuation"));
		}
	}
	for (const invalid of [
		" ",
		"\n",
		"3",
		"＋",
		"A",
		"。\uFE00",
		"。、",
		"〆〆",
		"",
	]) {
		assert(!matchesBoundary(invalid, "木", "punctuation"));
		assert(!matchesBoundary("木", invalid, "punctuation"));
		assert(!matchesBoundary(invalid, "。", "punctuation"));
	}
});
