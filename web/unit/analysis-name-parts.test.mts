import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps the printed word and dictionary role for each Japanese name candidate", async () => {
	const api = await import("../src/analysis/name-parts.mts").catch(() => null);
	assert(api);
	const { analyze, withDictionary } = await import(
		"../src/analysis/morphology.mts"
	);
	const text = "山田太郎が東京都から日本の東京大学へ。";
	const words = withDictionary((t) => analyze(t, text));
	assert.deepEqual(
		words.flatMap((w) => {
			const n = api.classify(w);
			return n ? [[n.term, n.kind, n.role, n.parts.length]] : [];
		}),
		[
			["山田", "person", "family", 1],
			["太郎", "person", "given", 1],
			["東京", "place", "general", 1],
			["日本", "place", "country", 1],
			["東京大学", "organization", "general", 1],
		],
	);
	const word = words[0];
	assert(word);
	assert.equal(api.classify({ ...word, unknown: true }), null);
	assert.equal(api.classify({ ...word, subtype: "一般" }), null);
	assert.equal(api.classify({ ...word, surface: "あ".repeat(121) }), null);
	assert.equal(
		api.classify({ ...word, subtype2: "一般", subtype3: null })?.kind,
		"other",
	);
	assert.equal(
		api.classify({ ...word, subtype2: "人名", subtype3: "一般" })?.role,
		"general",
	);
	assert.deepEqual(api.classify(word)?.parts, [word]);
});
