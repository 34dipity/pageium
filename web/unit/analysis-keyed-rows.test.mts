import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const book = "8".repeat(64);
const signal = new AbortController().signal;
const values = [
	"X",
	"X0",
	"X01",
	"X１",
	"X1",
	"Xa",
	"XA",
	"X-",
	"X－",
	"X−",
	"",
	"X𠮷",
	"X__proto__",
	"Xconstructor",
	"X𠮷",
	"X".repeat(41),
	"Y1",
];
const original = `${values.map((v) => `　${v}`).join("\r\n")}\n末`;
const table = {
	keyColumn: 2,
	prefix: "X",
	ranges: [{ page: 1, first: 1, last: 18 }],
};
const source = {
	base: "https://host/",
	books: async () => [{ id: book, title: "T", folder: "" }],
	text: async () => ({ pages: ["異なる", "同じ"], originals: { 1: original } }),
};
async function call(tool: string, args: object = {}) {
	const r = await execute(
		tool,
		{ book, table, source: "original", take: 20, ...args },
		source,
		signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}

test("keeps printed keys reusable and explains every omitted row", async () => {
	const r = await call("table_groups");
	assert.equal(r.total, 9);
	assert.deepEqual(
		[
			r.table.rows,
			r.table.groups,
			r.table.value,
			r.table.omitted,
			r.table.unreadable,
		],
		[18, 9, "18", 8, 0],
	);
	const data = await call("table_entries");
	assert.equal(data.pages[0].source, "original");
	for (const { key, left } of r.items) {
		const trace = await call("table_entries", { key });
		assert.equal(trace.total, left.count);
		assert.equal(left.value, String(left.count));
		for (const row of trace.items) {
			const c = row.keyCell;
			assert.equal(original.slice(c.start, c.end), `X${key}`);
			assert.equal(row.valueCell, null);
		}
	}
	const invalid = await call("table_entries", { issue: "key" });
	assert.deepEqual(
		invalid.items.map((x: { keyIssue: string }) => x.keyIssue),
		["blank", "dash", "dash", "dash", "blank", "long", "prefix", "missing"],
	);
	const repeated = await call("table_groups", { view: "repeated" });
	assert.deepEqual([repeated.total, repeated.items[0].key], [1, "𠮷"]);
});
test("requires a valid line and the selected reading on every page", async () => {
	for (const range of [
		{ page: 1, first: 1, last: 19 },
		{ page: 2, first: 1, last: 1 },
		{ page: 3, first: 1, last: 1 },
	]) {
		const r = await execute(
			"table_entries",
			{ book, source: "original", table: { ...table, ranges: [range] } },
			source,
			signal,
		);
		assert(!r.ok);
		assert(!r.text.includes("X__proto__"));
	}
});
