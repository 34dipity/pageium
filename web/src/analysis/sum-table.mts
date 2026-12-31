import assert from "node:assert/strict";
import { decimal } from "./table-amounts.mts";
import { type Cell, display } from "./table-cells.mts";

type Row = { page: number; line: number; cells: Cell[] };
type Blanks = "unknown" | "zero";
type Located = { page: number; line: number; cell: Cell };

function compare(entries: Located[], blanks: Blanks) {
	const last = entries.at(-1);
	assert(last && entries.length > 1);
	let units: bigint | null = 0n;
	const cells = entries.map(({ page, line, cell }, i) => {
		const term = i < entries.length - 1;
		const assumedZero =
			term &&
			blanks === "zero" &&
			(cell.kind === "blank" || cell.kind === "dash");
		if (term && !assumedZero) {
			if (cell.units === null) units = null;
			else if (units !== null) units += cell.units;
		}
		return { page, line, ...display(cell), assumedZero };
	});
	const expected = last.cell.units;
	const delta = units === null || expected === null ? null : units - expected;
	return {
		status:
			delta === null ? "incomplete" : delta === 0n ? "balanced" : "different",
		sum: units === null ? null : decimal(units),
		printed: expected === null ? null : decimal(expected),
		difference: delta === null ? null : decimal(delta),
		cells,
	};
}

export function sumTable(
	rows: Row[],
	axis: "rows" | "columns",
	blanks: Blanks,
) {
	const matrix = rows.map(({ page, line, cells }) =>
		cells.map((cell) => ({ page, line, cell })),
	);
	if (axis === "rows") return matrix.map((row) => compare(row, blanks));
	const first = matrix[0];
	assert(first);
	return first.map((_, i) =>
		compare(
			matrix.map((row) => {
				const item = row[i];
				assert(item);
				return item;
			}),
			blanks,
		),
	);
}
