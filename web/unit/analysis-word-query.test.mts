import assert from "node:assert/strict";
import { test } from "node:test";

test("normalizes dictionary queries before checking distinct words and span", async () => {
	const api = await import("../src/analysis/word-query.mts").catch(() => null);
	assert(api);
	assert.deepEqual(api.passageKeys(["  わたる ", "ｳﾐ"], "reading", 2), [
		"ワタル",
		"ウミ",
	]);
	assert.deepEqual(api.passageKeys(["わたる", "ワタル"], "surface", 2), [
		"わたる",
		"ワタル",
	]);
	for (const words of [
		["あ", "ｱ"],
		["Ａ", "a"],
		["空", "白", "海"],
		["a b", "c"],
		["海", " "],
	])
		assert.throws(() => api.passageKeys(words, "reading", 2));
	assert.equal(api.singleWord(" Ａ ", "surface"), "a");
});
