import assert from "node:assert/strict";
import { test } from "node:test";
import * as table from "../src/analysis/table-cells.mts";

test("locates exact fields before interpreting their values", () => {
	assert("fieldSpans" in table);
	const text = "表\r\n𠮷||é |０";
	const second = [...table.lines(text)][1];
	assert(second);
	const { count, found } = table.fieldSpans(text, second, [3, 2, 5], "pipe");
	assert.equal(count, 4);
	assert.deepEqual(found.get(2), { column: 2, start: 6, end: 6 });
	const cell = found.get(3);
	assert(cell);
	assert.equal(text.slice(cell.start, cell.end), "é ");
	assert.equal(found.has(1) || found.has(5), false);
});

const multiple = {
	from: 1,
	through: 2,
	width: 3,
	skip: 0,
	take: 8,
	source: "current",
	separator: "pipe",
} as const;
const pages = [
	"甲|i|o\n乙||ō",
	`丙|i|o\n丁|i|Ｏ\n注\n戊|i|${"x".repeat(129)}`,
].map((text, i) => ({ text, page: i + 1, book: "b", url: "u" }));
test("counts printed forms without merging visually similar keys", async () => {
	const api = await import("../src/analysis/printed-fields.mts").catch(
		() => null,
	);
	assert(api);
	const r = api.printedFields(pages, { ...multiple, columns: [3, 2] });
	assert.deepEqual([r.rows, r.total, r.next], [4, 3, null]);
	assert.deepEqual(
		r.items.map((item) => ("count" in item ? item.count : null)),
		[2, 1, 1],
	);
	assert.deepEqual(r.excluded, { narrow: 1, wide: 0, long: 1 });
});

test("traces exact or excluded lines without changing the underlying counts", async () => {
	const { printedFields } = await import("../src/analysis/printed-fields.mts");
	const args = { ...multiple, columns: [3, 2] };
	const traced = printedFields(pages, { ...args, values: ["o", "i"], skip: 1 });
	assert.equal(traced.total, 2);
	assert.equal(traced.view, "rows");
	assert.deepEqual(traced.items, [
		{
			values: ["o", "i"],
			page: 2,
			line: 1,
			start: 0,
			end: 5,
			cells: [
				{ column: 3, start: 4, end: 5 },
				{ column: 2, start: 2, end: 3 },
			],
		},
	]);
	const skipped = printedFields(pages, { ...args, view: "excluded", take: 1 });
	assert.deepEqual([skipped.total, skipped.next, skipped.rows], [2, 1, 4]);
	assert.deepEqual(skipped.excluded, traced.excluded);
});
