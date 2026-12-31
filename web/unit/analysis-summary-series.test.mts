import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const book = "a".repeat(64);
const tiny = `0.${"0".repeat(37)}1`;
const big = "7".repeat(40);
const imported = [
	"01|1.7|2.1|3.8",
	"01|１、７|２、１|3.8",
	"skip",
	"|２|－|2",
	"|3||",
	"|0|0",
	`|${big}|${tiny}|${big}`,
].join("\u2028");
const source = {
	base: "http://example.org/",
	books: async () => [{ id: book, title: "T", folder: "" }],
	text: async () => ({ pages: ["x"], originals: { 1: imported } }),
};
const signal = new AbortController().signal;
const ranges = [
	{ page: 1, first: 1, last: 2, firstColumn: 2 },
	{ page: 1, first: 4, last: 7, firstColumn: 2 },
];
const call = async (args: object) => {
	const r = await execute(
		"table_summary",
		{
			book,
			ranges,
			columns: [1, 2, 3],
			axis: "rows",
			source: "original",
			separator: "pipe",
			...args,
		},
		source,
		signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
};
test("keeps exact sums and requires a printed total even when blanks count as zero", async () => {
	const r = await call({ blanks: "zero", comma: "decimal" });
	assert.deepEqual(
		[r.series, r.unreadable, r.different, r.incomplete, r.assumedZero],
		[6, 2, 1, 2, 2],
	);
	assert.equal(r.pages.length, 1);
	assert.equal(r.pages[0].source, "original");
	assert.equal(r.items[0].sum, "3.8");
	assert.equal(r.items[1].status, "balanced");
	assert.deepEqual([r.items[2].first.line, r.items[2].assumedZero], [4, 1]);
	assert.equal(r.items[3].firstUnknown.kind, "blank");
	assert.equal(r.items[4].firstUnknown.kind, "missing");
	assert.deepEqual(
		[r.items[5].difference, r.items[5].sum],
		[tiny, big + tiny.slice(1)],
	);
	const u = await call({ view: "incomplete", skip: 1, take: 1 });
	assert.equal(u.total, 4);
	assert.equal(u.items[0].index, 3);
	assert.equal(u.next, 2);
	assert.equal(u.items[0].firstUnknown.text, "－");
	assert.equal((await call({ view: "different" })).items[0].first.line, 7);
});
test("distinguishes missing terms from blank terms without a total", async () => {
	const x = await call({
		blanks: "zero",
		total: "none",
		view: "issues",
		comma: "decimal",
	});
	assert.deepEqual([x.assumedZero, x.incomplete, x.total], [3, 1, 1]);
	assert.equal(x.items[0].firstUnknown.line, 6);
	assert.equal(x.items[0].sum, null);
	const one = await call({ total: "none", columns: [1], take: 1 });
	assert.equal(one.items[0].status, "summed");
	assert.equal(one.items[0].sum, "1.7");
	assert.equal(one.items[0].difference, null);
});
