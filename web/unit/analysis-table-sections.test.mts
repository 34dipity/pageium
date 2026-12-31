import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";
import { groupedTable } from "../src/analysis/table-sections.mts";

const range = { page: 1, first: 1, last: 1 };
const book = "4".repeat(64);
const table = { keyColumn: 1, ranges: [range] };

test("validates the full table and entry filters before reading a book", async () => {
	let calls = 0;
	const source = {
		base: "x/",
		books: async () => {
			calls++;
			return [];
		},
		text: async () => ({ pages: [] }),
	};
	const badRanges: unknown[] = [
		null,
		[],
		new Array(2),
		[1],
		[{}],
		[{ page: 1, first: 1 }],
		[{ ...range, spare: true }],
		[{ ...range, page: 0 }],
		[{ ...range, page: 100001 }],
		[{ ...range, page: 1.1 }],
		[{ ...range, first: -1 }],
		[{ ...range, first: 2 }],
		[{ ...range, last: "5" }],
		[{ ...range, last: 32000002 }],
		[{ ...range, last: 513 }],
		[range, range],
		[
			{ ...range, last: 5 },
			{ page: 1, first: 5, last: 7 },
		],
		[{ ...range, page: 2 }, range],
		Array.from({ length: 17 }, (_, i) => ({ ...range, page: i + 1 })),
	];
	const callsWithTables = [
		...badRanges.map((ranges) => ({ ...table, ranges })),
		{ ...table, keyColumn: 0 },
		{ ...table, keyColumn: "2" },
		{ ...table, valueColumn: 1 },
		{ ...table, valueColumn: null },
		{ ...table, prefix: 2 },
		{ ...table, prefix: "" },
		{ ...table, prefix: " \n" },
		{ ...table, prefix: "A\nB" },
		{ ...table, prefix: "𠮷".repeat(21) },
		{ ...table, prefix: "\ud800" },
		{ ...table, extra: "" },
	];
	const signal = new AbortController().signal;
	for (const input of [
		...callsWithTables.map((table) => ({ table })),
		{ table, key: "01", issue: "key" },
		{ table, issue: "value" },
		{ table, key: " 5" },
	]) {
		const r = await execute(
			"table_entries",
			{ book, ...input },
			source,
			signal,
		);
		assert.deepEqual(r, { ok: false, text: "Check the tool arguments." });
	}
	assert.equal(calls, 0);
});

test("accepts a full budget of disjoint ranges and counts rows across pages", () => {
	const ranges = Array.from({ length: 16 }, (_, i) => ({
		page: i + 1,
		first: 3,
		last: 34,
	}));
	const good = { ...table, ranges, prefix: "𠮷".repeat(20) };
	assert(groupedTable.table.accepts(good));
	assert(
		!groupedTable.table.accepts({
			...good,
			ranges: [{ page: 1, first: 2, last: 34 }, ...ranges.slice(1)],
		}),
	);
	assert(
		groupedTable.table.accepts({
			...table,
			ranges: [{ page: 100000, first: 32000001, last: 32000001 }],
		}),
	);
});
