import assert from "node:assert/strict";
import { test } from "node:test";

test("limits the analysis to selected visible books and counts unavailable pages", async () => {
	const api = await import("../src/analysis/corpus.mts").catch(() => null);
	assert(api);
	const titles = ["a", "b", "c"].map((c) => ({
		title: c,
		folder: "Group",
		id: c.repeat(64),
	}));
	const [a, b, c] = titles;
	assert(a && b && c);
	const reads: string[] = [];
	const library = {
		base: "https://example.org/one/",
		books: async () => titles,
		text: async (id: string) => {
			reads.push(id);
			return id === b.id
				? null
				: { pages: ["空", " "], citations: [6, 3], originals: { "1": "□" } };
		},
	};
	const signal = new AbortController().signal;
	const result = await api.collect(library, [c.id, b.id], signal);
	assert.deepEqual(reads, [c.id, b.id]);
	assert.deepEqual(result.coverage, {
		books: 2,
		missing: [b.id],
		pages: 2,
		empty: 1,
		reviewed: 1,
	});
	const first = result.pages[0];
	assert(first);
	assert.equal(first.book, c.id);
	assert.equal(first.page, 1);
	assert.equal(first.original, "□");
	assert.equal(first.record, "https://example.org/one/pages/6");
	assert.equal(
		first.url,
		`https://example.org/one/#book=${c.id}&folder=&page=1`,
	);
	await assert.rejects(api.collect(library, [a.id, "d".repeat(64)], signal));
	await assert.rejects(api.collect(library, [a.id, a.id], signal));
	assert.equal(reads.length, 2);
});
