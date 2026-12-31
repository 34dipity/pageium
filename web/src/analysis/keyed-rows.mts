import type { Page } from "./corpus.mts";
import { amount, decimal } from "./table-amounts.mts";
import { type Cell, display } from "./table-cells.mts";
import type { groupedTable, Table } from "./table-sections.mts";
import { selectRows } from "./table-selection.mts";
import type { Args } from "./tool.mts";

function keyFrom(cell: Cell, prefix: string) {
	const value = cell.text?.trim();
	if (!value) return { key: null, keyIssue: cell.kind };
	if (!value.startsWith(prefix)) return { key: null, keyIssue: "prefix" };
	const key = value.slice(prefix.length).trim();
	if (!key) return { key: null, keyIssue: "blank" };
	if (/^[-−－]$/u.test(key)) return { key: null, keyIssue: "dash" };
	if (/[\p{Cs}]/u.test(key)) return { key: null, keyIssue: "invalid" };
	return { key, keyIssue: null };
}

const one = amount("1", "standard");
export function keyedRows(
	pages: Page[],
	a: Args<typeof groupedTable>,
	table: Table = a.table,
) {
	const { prefix = "", keyColumn, valueColumn } = table;
	const groups = new Map<number, number[]>();
	for (const { page, first, last } of table.ranges) {
		const list = groups.get(page) ?? [];
		for (let i = first; i <= last; i++) list.push(i);
		groups.set(page, list);
	}
	const columns = valueColumn ? [keyColumn, valueColumn] : [keyColumn];
	const selected = Array.from(groups, ([page, lines]) =>
		selectRows(pages, { ...a, page, lines, columns }),
	);
	const rows = selected
		.flatMap((r) => r.rows)
		.map((row) => {
			const [field, measure] = row.cells;
			if (!field) throw new Error("Missing key column");
			const { page, line, start, end } = row;
			const units = measure ? measure.units : one;
			const { column, text } = field;
			const keyCell = { column, start: field.start, end: field.end, text };
			return {
				page,
				line,
				start,
				end,
				...keyFrom(field, prefix),
				keyCell,
				valueCell: measure ? display(measure) : null,
				units,
			};
		});
	return { pages: selected.flatMap((r) => r.pages), rows };
}
export type Entries = ReturnType<typeof keyedRows>;

export function entry({ units, ...row }: Entries["rows"][number]) {
	return { ...row, value: units === null ? null : decimal(units) };
}
