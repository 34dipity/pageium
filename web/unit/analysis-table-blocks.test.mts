import assert from "node:assert/strict";
import { test } from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

const book = "5".repeat(64),
	signal = new AbortController().signal;
const range = { page: 1, first: 1, last: 3 };
const ranges = [range];
const columns = Array.from({ length: 128 }, (_, i) => i + 1);
test("rejects excessive or ambiguous table work before opening a book", async () => {
	let read = 0;
	const source = {
		base: "x/",
		books: async () => {
			read++;
			return [];
		},
		text: async () => ({ pages: [] }),
	};
	const summary = { book, ranges, columns };
	const overlap = { book, ranges, compare: ranges, width: 3 };
	const bad = [
		null,
		[],
		[null],
		["1"],
		new Array(1),
		[range, range],
		[{ ...range, firstColumn: 0 }],
		[{ ...range, firstColumn: null }],
		[{ ...range, firstColumn: 32000000 }],
		[{ ...range, page: 0 }],
		[{ ...range, first: 5 }],
		[{ ...range, keyColumn: 2 }],
		[{ ...range, last: 513 }],
		[{ page: 2, first: 1, last: 1 }, range],
		Array.from({ length: 17 }, (_, i) => ({ ...range, page: i + 1 })),
	];
	const check = async (tool: string, args: object) => {
		const result = await execute(tool, args, source, signal);
		assert.deepEqual(result, { ok: false, text: "Check the tool arguments." });
	};
	for (const ranges of bad) {
		await check("table_summary", { ...summary, ranges });
		await check("table_overlap", { ...overlap, ranges });
		await check("table_overlap", { ...overlap, compare: ranges });
	}
	for (const cols of [
		[],
		[1, 1],
		[0],
		[2.5],
		["3"],
		new Array(2),
		[...columns, 129],
	])
		await check("table_summary", { ...summary, columns: cols });
	for (const args of [
		{ axis: "rows", columns: [1] },
		{ total: "none", view: "different" },
		{ ranges: [{ ...range, last: 1 }] },
		{ ranges: [{ ...range, last: 257 }] },
	])
		await check("table_summary", { ...summary, ...args });
	for (const args of [
		{ width: 0 },
		{ width: 129 },
		{ compare: [{ ...range, last: 2 }] },
		{ compareSource: "other" },
		{
			width: 128,
			ranges: [{ ...range, last: 257 }],
			compare: [{ ...range, last: 257 }],
		},
	])
		await check("table_overlap", { ...overlap, ...args });
	await check("analyze_batch", {
		calls: [
			{ tool: "table_overlap", arguments: overlap },
			{ tool: "table_summary", arguments: { ...summary, ranges: [] } },
		],
	});
	assert.equal(read, 0);
});
test("includes the maximum table area in its schema and summary", async () => {
	const full = Array.from({ length: 16 }, (_, i) => ({
		page: i + 1,
		first: 1,
		last: 16,
	}));
	const body = Array(16).fill(Array(128).fill("1").join("|")).join("\n");
	const source = {
		base: "x/",
		books: async () => [{ id: book, title: "t", folder: "" }],
		text: async () => ({ pages: Array(16).fill(body) }),
	};
	const args = {
		book,
		ranges: full,
		columns,
		separator: "pipe",
		total: "none",
	};
	const r = await execute("table_summary", args, source, signal);
	assert(r.ok, r.text);
	const value = JSON.parse(r.text);
	assert.deepEqual(
		[value.rows, value.total, value.items[0].sum],
		[256, 128, "256"],
	);
	const schema = definitions.find(
		(t) => t.name === "table_summary",
	)?.inputSchema;
	assert(schema);
	assert.deepEqual(schema.required, ["book", "ranges", "columns"]);
	assert.equal(schema.properties.columns?.maxItems, 128);
});
