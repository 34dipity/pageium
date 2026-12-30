import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps comparisons disjoint and ties each statistic to its own book", async () => {
	const api = await import("../src/analysis/metrics.mts").catch(() => null);
	assert(api);
	const a = "1".repeat(64),
		b = "2".repeat(64);
	const source = {
		base: "https://h/",
		books: async () => [a, b].map((id) => ({ id, title: "t", folder: "" })),
		text: async (id: string) => ({
			pages: id === a ? ["sea sea sky", "sky sea"] : ["sky sky"],
		}),
	};
	const s = new AbortController().signal;
	const first = await api.frequency.run({ books: [a] }, source, s);
	assert.equal(first.terms[0]?.term, "sea");
	assert.equal(first.terms[0]?.count, 3);
	const pairs = await api.pairs.run({ query: "sea" }, source, s);
	assert.equal(pairs.terms[0]?.term, "sky");
	assert.equal(pairs.terms[0]?.together, 2);
	const diff = await api.contrast.run(
		{ books: [a], reference: [b] },
		source,
		s,
	);
	assert.equal(diff.terms[0]?.reference, 0);
	assert.equal(diff.terms[0]?.sample.book, a);
	assert.equal(diff.terms[1]?.referenceSample?.book, b);
	await assert.rejects(
		api.contrast.run({ books: [a], reference: [a] }, source, s),
	);
});
