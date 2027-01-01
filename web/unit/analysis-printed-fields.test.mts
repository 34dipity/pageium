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
