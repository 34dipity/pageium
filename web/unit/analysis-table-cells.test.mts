import assert from "node:assert/strict";
import { test } from "node:test";
import * as grid from "../src/analysis/table-cells.mts";

test("preserves empty fields and physical lines in the selected order", () => {
	const text = "本\r\n\r𠮷　 3 　　　　－　２．０　\u2028長\u2029";
	const rows = [...grid.lines(text)];
	assert.deepEqual(
		rows.map((r) => [r.line, text.slice(r.start, r.end)]),
		[
			[1, "本"],
			[2, ""],
			[3, "𠮷　 3 　　　　－　２．０　"],
			[4, "長"],
			[5, ""],
		],
	);
	const at = rows[2];
	assert(at);
	const row = grid.fields(text, at, [7, 2, 3, 6, 8, 9], {
		separator: "ideographic",
		comma: "standard",
	});
	assert.equal(row.count, 8);
	assert.deepEqual(
		row.cells.map(grid.display).map((c) => [c.kind, c.text, c.value]),
		[
			["number", "２．０", "2"],
			["number", " 3 ", "3"],
			["blank", "", null],
			["dash", "－", null],
			["blank", "", null],
			["missing", null, null],
		],
	);
	for (const c of row.cells)
		if (c.start !== null && c.end !== null)
			assert.equal(c.text, text.slice(c.start, c.end));
});
