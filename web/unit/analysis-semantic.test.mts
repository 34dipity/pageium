import assert from "node:assert/strict";
import { test } from "node:test";

test("ranks plausible passages and cites current text without exposing embeddings", async () => {
	const api = await import("../src/analysis/semantic.mts").catch(() => null);
	assert(api);
	const { lookup } = await import("../src/analysis/vectors.mts");
	const question = new Float32Array(384);
	question[0] = 1;
	const unrelated = new Float32Array(384);
	unrelated[1] = 1;
	const pages = ["山", "海\n を渡った。", "雪"].map((text, i) => ({
		text,
		url: "u",
		book: "b",
		page: i + 1,
		original: "private",
	}));
	const vectors = [unrelated, question, question];
	const { indexed } = lookup(pages, { get: () => vectors.shift() ?? null });
	const r = api.semantic(indexed, "海", question, 0, 1);
	assert.deepEqual([r.total, r.next, r.hits[0]?.context.page], [2, 1, 2]);
	assert.equal(r.hits[0]?.context.match, pages[1]?.text);
	assert.equal(r.hits[0]?.similarity, 1);
	assert(!/private|vectors/.test(JSON.stringify(r)));
	assert.throws(() => api.semantic(indexed, "海", question.slice(2), 1, 1));
});

test("separates unfiltered neighbors from thresholded semantic matches", async () => {
	const { semantic } = await import("../src/analysis/semantic.mts");
	const { lookup } = await import("../src/analysis/vectors.mts");
	const vector = (a: number) => {
		const v = new Float32Array(384);
		v[0] = a;
		v[1] = Math.sqrt(1 - a * a);
		return v;
	};
	const pages = ["航海", "乗り物", "旅路"].map((text, i) => ({
		text,
		page: i + 1,
		book: "b",
		url: "u",
	}));
	const values = [vector(0.86), vector(0.85), vector(0.92)];
	const { indexed } = lookup(pages, { get: () => values.shift() ?? null });
	const strict = semantic(indexed, "乗り物", vector(1), 0, 3);
	assert(!strict.hits.some((x) => x.context.page === 1));
	const neighbors = semantic(indexed, "乗り物", vector(1), 0, 2, "nearest");
	assert.deepEqual([neighbors.total, neighbors.next], [3, 2]);
	assert.deepEqual(
		neighbors.hits.map((h) => [h.context.page, h.meetsThreshold]),
		[
			[3, true],
			[1, false],
		],
	);
	assert(neighbors.hits.every((h) => h.score === h.similarity));
	assert.equal(
		semantic(indexed, "乗り物", vector(1), 2, 2, "nearest").next,
		null,
	);
});

test("keeps a qualifying passage when shared terms boost a weaker passage", async () => {
	const { semantic } = await import("../src/analysis/semantic.mts");
	const { lookup } = await import("../src/analysis/vectors.mts");
	const { LibraryText } = await import("../src/library-text.mts");
	const text = `ocean currents ${"w".repeat(396)} channel`;
	const row = new Float32Array(768);
	row[0] = 0.8;
	row[1] = 0.6;
	row[384] = 0.9;
	row[385] = Math.sqrt(0.19);
	const store = { get: () => row };
	const { indexed } = lookup([{ book: "b", url: "u", page: 1, text }], store);
	const vector = new Float32Array(384);
	vector[0] = 1;
	const query = "ocean currents";
	for (const mode of ["hybrid", "nearest"] as const) {
		const result = semantic(indexed, query, vector, 0, 3, mode);
		assert.equal(result.hits[0]?.context.start, 336);
		assert.equal(result.hits[0]?.meetsThreshold, true);
	}
	const library = new LibraryText();
	library.add("b", [text]);
	assert(library.embed(store));
	assert.equal(
		library.relate({ query, books: ["b"], offset: 0, limit: 5 }, vector).length,
		1,
	);
});
