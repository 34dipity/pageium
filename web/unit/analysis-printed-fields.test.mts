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
	`丙|i|o\n丁|i|Ｏ\n注\n戊|i|${"x".repeat(41)}`,
].map((text, i) => ({ text, page: i + 1, book: "b", url: "u" }));
test("counts printed forms without merging visually similar keys", async () => {
	const api = await import("../src/analysis/printed-fields.mts").catch(
		() => null,
	);
	assert(api);
	const r = api.printedFields(pages, { ...multiple, columns: [3, 2] });
	assert.deepEqual([r.rows, r.total, r.next], [4, 3, null]);
	assert.deepEqual(r.excluded, { narrow: 1, wide: 0, long: 1 });
});
