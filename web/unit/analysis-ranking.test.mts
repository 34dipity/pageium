import assert from "node:assert/strict";
import { test } from "node:test";

test("scores distinct query terms with page length and document frequency", async () => {
	const api = await import("../src/analysis/ranking.mts").catch(() => null);
	assert(api);
	const pages = ["Blue", "blue blue", "gold blue", "gold", "unrelated", ""].map(
		(text, i) => ({ url: `p${i}`, page: i + 1, book: "a", text }),
	);
	const r = api.rank(pages, "blue blue gold", 1, 0, 2);
	assert.equal(r.documents, 5);
	assert.equal(r.total, 4);
	assert.equal(r.next, 2);
	assert.equal(r.hits[0]?.page, 3);
	assert.equal(r.hits[0]?.matched.length, 2);
	assert.equal(r.hits[0]?.match, "gold");
	const short = api.rank(pages, "gold", 1, 0, 5);
	assert.equal(short.hits[0]?.page, 4);
	const idf = Math.log(1 + 3.5 / 2.5);
	assert(
		Math.abs(
			(short.hits[0]?.score ?? 0) -
				(idf * 2.2) / (1 + 1.2 * (0.25 + 0.75 / 1.4)),
		) < 1e-8,
	);
	assert.equal(api.rank(pages, "other", 1, 0, 10).total, 0);
	assert.throws(() => api.rank(pages, "   ", 1, 0, 3));
});

test("anchors rank and similarity excerpts to counted words and uninterrupted clusters", async () => {
	const { rank } = await import("../src/analysis/ranking.mts");
	const { similar } = await import("../src/analysis/similar.mts");
	for (const [text, q, width, expected] of [
		["concatenate the cat", "cat", 1, "cat"],
		["a b ＡＢ", "ab", 2, "ＡＢ"],
		["\u3131\u314f ㍍", "メー", 2, "㍍"],
		["𠮷 山 𠮷山", "𠮷山", 2, "𠮷山"],
	] as const) {
		const p = { url: "page", text, book: "a", page: 1 };
		const anchor = { ...p, page: 2, text: q };
		for (const hit of [
			rank([p], q, width, 0, 1).hits[0],
			similar([anchor, p], anchor, width, 1, 0, 1).hits[0],
		]) {
			assert(hit);
			assert.equal(hit.start, text.lastIndexOf(expected));
			assert.equal(hit.match, expected);
			assert.equal(hit.end, hit.start + expected.length);
		}
	}
});
