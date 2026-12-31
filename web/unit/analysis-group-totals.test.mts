import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const book = "1".repeat(64);
const signal = new AbortController().signal;
const table = {
	keyColumn: 1,
	valueColumn: 2,
	ranges: [{ page: 1, first: 1, last: 5 }],
};
const compare = { keyColumn: 1, ranges: [{ page: 2, first: 1, last: 3 }] };
async function totals(args: object, first: string) {
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "T", folder: "" }],
		text: async () => ({ pages: [first, "a\na\nb"] }),
	};
	const r = await execute(
		"table_groups",
		{ book, table, separator: "pipe", ...args },
		source,
		signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}

test("distinguishes absent groups from omitted keys and unknown values", async () => {
	const first = "a|1\na|1\n|5\nc|2\nd|invalid";
	const r = await totals({ compare, absent: "zero" }, first);
	assert.deepEqual(
		[r.table.rows, r.table.omitted, r.table.unreadable, r.table.value],
		[5, 1, 1, null],
	);
	const keys = (o: typeof r) => o.items.map((x: { key: string }) => x.key);
	assert.deepEqual(keys(r), ["a", "c", "d", "b"]);
	assert.deepEqual(
		r.items.map((i: { difference: string | null }) => i.difference),
		["0", "2", null, null],
	);
	assert.deepEqual(keys(await totals({ compare, view: "unpaired" }, first)), [
		"c",
		"d",
		"b",
	]);
	assert.deepEqual(keys(await totals({ view: "unknown" }, first)), ["d"]);
	assert.deepEqual(
		keys(await totals({ compare, view: "unknown", absent: "zero" }, first)),
		["d", "b"],
	);
});

test("accounts for every decimal place and interprets the chosen comma", async () => {
	const unit = `0.${"0".repeat(37)}1`,
		large = "9".repeat(40);
	const r = await totals(
		{ comma: "decimal" },
		[`a|${unit}`, `a|${large}`, "b|一、三", "b|−0.8", "b|.5"].join("\n"),
	);
	assert.equal(r.items[0].left.value, large + unit.slice(1));
	assert.equal(r.items[1].left.value, null);
	assert.equal(r.table.unreadable, 1);
	const x = await totals(
		{ comma: "decimal" },
		"a|一、三\na|−0.8\na|０．５\na|0\nb|−１",
	);
	assert.equal(x.items[0].left.value, "1");
	assert.equal(x.table.value, "0");
});

test("rejects incompatible modes across a batch before opening a book", async () => {
	let calls = 0;
	const source = {
		base: "x/",
		books: async () => {
			calls++;
			return [];
		},
		text: async () => ({ pages: [] }),
	};
	for (const args of [
		{ absent: "zero" },
		{ view: "different" },
		{ view: "unpaired" },
		{ compare: { ...compare, prefix: "" } },
		{ compare: { ...compare, keyColumn: -1 } },
	]) {
		const r = await execute(
			"analyze_batch",
			{
				calls: [
					{ tool: "table_entries", arguments: { book, table } },
					{ tool: "table_groups", arguments: { book, table, ...args } },
				],
			},
			source,
			signal,
		);
		assert(!r.ok);
	}
	assert.equal(calls, 0);
});
