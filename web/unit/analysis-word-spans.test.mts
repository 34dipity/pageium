import assert from "node:assert/strict";
import { test } from "node:test";

test("round trips exact word boundaries up to the page limit and rejects damaged spans", async () => {
	const api = await import("../src/analysis/word-spans.mts").catch(() => null);
	assert(api);
	const { WordTags, parseTags } = await import("../src/analysis/word-tags.mts");
	const { analyze, withDictionary } = await import(
		"../src/analysis/morphology.mts"
	);
	const raw = "𠮷\t東京で は\u3099 走った。\n";
	const words = withDictionary((t) => analyze(t, raw));
	const table = new WordTags();
	const data = api.packWords(table, words);
	const tags = parseTags(table.bytes());
	assert.deepEqual(api.unpackWords(tags, raw, data), words);
	for (const bad of [
		data.subarray(1),
		data.subarray(8),
		data.subarray(0, -8),
		Buffer.concat([data, data]),
	])
		assert.throws(() => api.unpackWords(tags, raw, bad));
	assert.throws(() => api.unpackWords([], raw, data));
	const first = words[0];
	assert(first);
	const edge = { ...first, start: 65535, end: 65536, surface: "x" };
	const last = api.packWords(table, [edge]);
	assert.deepEqual(api.unpackWords(tags, `${" ".repeat(65535)}x`, last), [
		edge,
	]);
});
