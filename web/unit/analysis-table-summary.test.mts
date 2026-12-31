import assert from "node:assert/strict";
import { test } from "node:test";

test("adds aligned columns across disjoint page ranges and cites unresolved positions", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "table_summary";
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	const book = "3".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "T", folder: "" }],
		text: async () => ({
			pages: [
				"A　１.１　０　3\nB　2　　1",
				"見出し\n3　－　2",
				"計　計　６.１　0　5",
			],
			citations: [4, 5, 6],
		}),
	};
	const ranges = [
		{ page: 1, first: 1, last: 2, firstColumn: 2 },
		{ page: 2, first: 2, last: 2 },
		{ page: 3, first: 1, last: 1, firstColumn: 3 },
	];
	const read = async (args: object) => {
		const r = await execute(
			name,
			{ book, ranges, columns: [1, 3, 2], ...args },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	};
	const x = await read({ take: 2 });
	assert.deepEqual([x.total, x.next, x.pages.length, x.rows], [3, 2, 3, 4]);
	assert.equal(x.pages[2].record, "https://host/pages/6");
	const [a, b] = x.items;
	assert.deepEqual(
		[a.index, a.sum, a.printed, a.difference, a.status],
		[1, "6.1", "6.1", "0", "balanced"],
	);
	assert.deepEqual(
		[b.index, b.status, b.difference, b.last.column],
		[3, "different", "1", 5],
	);
	const z = (await read({ skip: x.next })).items[0];
	assert.deepEqual(
		[
			z.status,
			z.unreadable,
			z.firstUnknown.page,
			z.firstUnknown.line,
			z.firstUnknown.column,
		],
		["incomplete", 2, 1, 2, 3],
	);
	const c = await read({ blanks: "zero" });
	assert.deepEqual(
		[c.items[2].sum, c.items[2].assumedZero, c.items[2].status],
		["0", 2, "balanced"],
	);
	assert.equal((await read({ view: "issues", blanks: "zero" })).total, 1);
});
