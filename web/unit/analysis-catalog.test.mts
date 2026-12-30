import assert from "node:assert/strict";
import { test } from "node:test";

test("lists titles without downloading text and reads one visible book at a time", async () => {
	const api = await import("../src/analysis/catalog.mts").catch(() => null);
	assert(api);
	const one = "1".repeat(64),
		two = "2".repeat(64);
	let visible = true;
	let calls = 0;
	const source = {
		base: "https://host/",
		books: async () =>
			visible
				? [
						{ id: one, title: "春 Ａ", folder: "棚" },
						{ id: two, title: "冬", folder: "棚" },
					]
				: [],
		text: async (id: string) => {
			assert.equal(id, one);
			calls++;
			return {
				pages: ["水", "島"],
				citations: [4, 5],
				originals: { "2": "海" },
			};
		},
	};
	const signal = new AbortController().signal;
	const result = await api.listBooks.run({ query: "春a" }, source, signal);
	assert.equal(result.total, 1);
	assert.equal(result.books[0]?.id, one);
	assert.equal(calls, 0);
	assert.equal((await api.listBooks.run({ take: 1 }, source, signal)).next, 1);
	const args = { book: one, page: 2, source: "original" };
	const page = await api.page.run(args, source, signal);
	assert.equal(page.record, "https://host/pages/5");
	assert.equal(page.text, "海");
	visible = false;
	await assert.rejects(api.page.run(args, source, signal));
	assert.equal(calls, 1);
});
