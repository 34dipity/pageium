import assert from "node:assert/strict";
import type { BlockRows } from "./block-rows.mts";
import { type Cell, display } from "./table-cells.mts";

function locate({ page, line }: BlockRows[number], cell: Cell) {
	return { page, line, ...display(cell) };
}
function match(a: Cell, b: Cell) {
	if (a.text === null || b.text === null) return "unknown";
	return a.text === b.text ? "equal" : "different";
}
export function compareCells(
	left: BlockRows,
	right: BlockRows,
	view: "all" | "issues" | "different" | "unknown",
	skip: number,
	take: number,
) {
	const counts = {
		cells: 0,
		equal: 0,
		equalBlank: 0,
		different: 0,
		unknown: 0,
	};
	let total = 0;
	const items = [];
	for (const [i, row] of left.entries()) {
		const other = right[i];
		assert(other && row.cells.length === other.cells.length);
		for (const [j, a] of row.cells.entries()) {
			const b: Cell | undefined = other.cells[j];
			assert(b);
			const status = match(a, b);
			counts.cells++;
			counts[status]++;
			if (status === "equal" && a.kind === "blank") counts.equalBlank++;
			if (
				view !== "all" &&
				view !== status &&
				!(view === "issues" && status !== "equal")
			)
				continue;
			const at = total++;
			if (at >= skip && items.length < take)
				items.push({
					row: i + 1,
					column: j + 1,
					status,
					left: locate(row, a),
					right: locate(other, b),
				});
		}
	}
	return {
		...counts,
		total,
		items,
		next: skip + take < total ? skip + take : null,
	};
}
