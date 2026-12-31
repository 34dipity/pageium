import assert from "node:assert/strict";
import { test } from "node:test";

test("checks every direct offset character against the grapheme segmenter", async () => {
	const api = await import("../src/analysis/reading-contexts.mts").catch(
		() => null,
	);
	assert(api);
	const { usesUnitOffsets } = api;
	const { clusters } = await import("../src/analysis/pages.mts");
	assert.equal(typeof usesUnitOffsets, "function");
	const allowed = [];
	for (let code = 0; code < 65536; code++) {
		const char = String.fromCharCode(code);
		if (usesUnitOffsets(char)) allowed.push(char);
	}
	const sample = allowed.join("");
	assert(usesUnitOffsets("窓辺で集う。\n一九五〇年（昭和二十五年）"));
	assert(usesUnitOffsets(sample));
	assert.doesNotMatch(
		sample,
		/[\p{Mark}\p{Grapheme_Extend}\p{Cf}\p{Cs}\p{sc=Hangul}\r]/u,
	);
	for (const { segment } of clusters.segment(
		sample + allowed.reverse().join(""),
	))
		assert.equal(segment.length, 1);
	for (const char of [
		"\u3099",
		"ﾞ",
		"𠮷",
		"\u{E0100}",
		"\r",
		"\u200d",
		"\u1100",
		"\u0308",
	]) {
		assert(!usesUnitOffsets(`本${char}の山`));
	}
});
