import assert from "node:assert/strict";
import { test } from "node:test";
import { definitions } from "../src/analysis/dispatch.mts";
import { display, fields, type Layout } from "../src/analysis/table-cells.mts";
import * as rows from "../src/analysis/table-rows.mts";

test("reads separate formats in selection order across shifted columns", () => {
	const text = "𠮷　九、二％　１、２００世帯　２、０００人　４０";
	const selection = {
		separator: "ideographic",
		comma: "standard",
		columnFormats: [
			{ comma: "thousands", suffix: "人" },
			{ comma: "thousands", suffix: "世帯" },
			{ comma: "decimal", suffix: "％" },
		],
	} as const;
	function read(layout: Layout) {
		const { cells } = fields(
			text,
			{ line: 1, start: 0, end: text.length },
			[4, 3, 2, 5, 6],
			layout,
		);
		return cells.map(display);
	}
	const cells = read(selection);
	assert.deepEqual(
		cells.map((c) => c.value),
		["2000", "1200", "9.2", "40", null],
	);
	assert.equal(cells[4]?.kind, "missing");
	for (const c of cells) {
		if (c.start !== null && c.end !== null)
			assert.equal(text.slice(c.start, c.end), c.text);
	}
	assert.deepEqual(
		read({ ...selection, columnFormats: undefined }).map((c) => c.value),
		[null, null, null, "40", null],
	);
	assert("commaStyles" in rows);
	assert.deepEqual(rows.commaStyles, rows.tableScope.comma.schema.enum);
});

test("offers read only ratio checks individually and in batches", () => {
	const def = definitions.find((t) => t.name === "table_ratios");
	assert(def?.annotations.readOnlyHint);
	const batch = definitions.find((t) => t.name === "analyze_batch");
	assert.match(JSON.stringify(batch?.inputSchema), /"table_ratios"/u);
});
