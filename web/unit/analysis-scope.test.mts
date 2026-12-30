import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps coverage for missing books and scopes results by printed position", async () => {
	const api = await import("../src/analysis/scope.mts").catch(() => null);
	assert(api);
	const one = "a".repeat(64),
		two = "b".repeat(64);
	const source = {
		base: "https://host/",
		books: async () =>
			[one, two].map((id) => ({ id, title: "本", folder: "" })),
		text: async (id: string) =>
			id === one ? { pages: ["a", "b", "c", ""] } : null,
	};
	const t = api.onPages(
		"test",
		"Count pages.",
		{},
		(pages, { skip, take }) => ({
			numbers: pages.map((v) => v.page),
			skip,
			take,
		}),
	);
	const call = (args: unknown) =>
		t.run(args, source, new AbortController().signal);
	const all = await call({ from: 2, through: 3 });
	assert.deepEqual(all.numbers, [2, 3]);
	assert.deepEqual(all.coverage.missing, [two]);
	assert.equal(all.coverage.pages, 4);
	assert.equal(all.coverage.empty, 1);
	assert.equal(all.coverage.selected, 2);
	assert.equal((await call({ books: [one] })).coverage.books, 1);
	await assert.rejects(call({ from: 4, through: 3 }));
	await assert.rejects(call({ books: [] }));
	await assert.rejects(call({ books: ["c".repeat(64)] }));
});

test("awaits local page analysis before adding the selected scope", async () => {
	const { onPages } = await import("../src/analysis/scope.mts");
	const tool = onPages(
		"page_report",
		"Inspect visible pages.",
		{},
		async (pages) => ({ tokens: pages.length + 42 }),
	);
	const source = {
		base: "https://host/",
		books: async () => [],
		text: async () => null,
	};
	const r = await tool.run({}, source, new AbortController().signal);
	assert.deepEqual(
		{ ...r, coverage: undefined },
		{ tokens: 42, coverage: undefined },
	);
	assert.equal(r.coverage.selected, 0);
});
