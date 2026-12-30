import assert from "node:assert/strict";
import { test } from "node:test";

test("ranks a cited sentence per page by the closest combination of word forms", async () => {
	const api = await import("../src/analysis/passages.mts").catch(() => null);
	assert(api);
	const pages = [
		"海を見てから渡る。海を渡った。",
		"海。渡る",
		"船で海を静かに渡る。",
		"渡る海",
	].map((text, i) => ({ book: "b", url: "u", text, page: i + 1 }));
	const r = api.passages(pages, ["渡る", "海"], "lemma", 12, 0, 2);
	assert.deepEqual([r.total, r.matches, r.next], [3, 4, 2]);
	assert.deepEqual(
		r.hits.map((h) => h.context.match),
		["渡る海", "海を渡っ"],
	);
	assert.deepEqual(
		r.hits[1]?.terms.map((t) => t.surface),
		["渡っ", "海"],
	);
	assert.equal(
		api.passages(pages, ["渡る", "海"], "surface", 3, 0, 20).total,
		1,
	);
	assert.throws(() => api.passages([], ["Ａ", "a"], "surface", 3, 0, 2));
	assert.throws(() => api.passages([], ["うみ", "ウミ"], "reading", 3, 0, 2));
});
