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

test("checks dictionary queries and disjoint groups before starting work", async () => {
	const { lemmaSearch, nearbyTerms, findPassages } = await import(
		"../src/analysis/language.mts"
	);
	const { contrast } = await import("../src/analysis/metrics.mts");
	const { InputError } = await import("../src/analysis/tool.mts");
	const id = "a".repeat(64);
	for (const t of [lemmaSearch, nearbyTerms]) {
		assert.throws(() => t.prepare({ query: "春 夏" }), InputError);
		assert.doesNotThrow(() => t.prepare({ query: "春" }));
	}
	assert.throws(
		() => findPassages.prepare({ terms: ["春", "夏", "秋"], span: 2 }),
		InputError,
	);
	assert.throws(
		() => findPassages.prepare({ terms: ["あ", "ア"], field: "reading" }),
		InputError,
	);
	assert.throws(
		() => contrast.prepare({ books: [id], reference: [id] }),
		InputError,
	);
});
