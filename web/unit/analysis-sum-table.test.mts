import assert from "node:assert/strict";
import { test } from "node:test";
import { sumTable } from "../src/analysis/sum-table.mts";
import { fields } from "../src/analysis/table-cells.mts";

test("compares whole series without filling missing totals", () => {
	const make = (text: string, line: number) => {
		const row = fields(text, { start: 0, end: text.length, line }, [1, 3, 4], {
			separator: "pipe",
			comma: "standard",
		});
		return { ...row, page: 1 };
	};
	const rows = [
		make("0.1|99|.2|0.3", 1),
		make("0.2|33|－|0.3", 2),
		make("0.3||", 4),
	];
	const overall = sumTable(rows, "columns", "zero");
	const columns = overall.map(({ sum, printed, difference, status }) => [
		sum,
		printed,
		difference,
		status,
	]);
	assert.deepEqual(columns, [
		["0.3", "0.3", "0", "balanced"],
		[null, null, null, "incomplete"],
		["0.6", null, null, "incomplete"],
	]);
	const incomplete = sumTable(rows, "rows", "unknown");
	assert(incomplete.every((item) => item.status === "incomplete"));
	const byLine = sumTable(rows, "rows", "zero");
	const row = byLine[1];
	assert(row);
	assert.deepEqual(
		[row.sum, row.printed, row.difference, row.status],
		["0.2", "0.3", "-0.1", "different"],
	);
	assert.equal(row.cells[1]?.assumedZero, true);
	assert.equal(row.cells[1]?.text, "－");
	assert.equal(row.cells[1]?.value, null);
	assert.equal(byLine[2]?.cells[2]?.kind, "missing");
	assert.equal(byLine[2]?.cells[2]?.assumedZero, false);
});
