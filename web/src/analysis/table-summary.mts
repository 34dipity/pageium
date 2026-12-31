import assert from "node:assert/strict";
import { readBlock } from "./block-rows.mts";
import { collect } from "./corpus.mts";
import { choice } from "./fields.mts";
import { sumTable } from "./sum-table.mts";
import { blockScope, positions, rowCount } from "./table-blocks.mts";
import { tableFormat } from "./table-rows.mts";
import { InputError, tool } from "./tool.mts";
export const tableSummary = tool(
	"table_summary",
	"Check totals across ordered ranges. Columns start at 1 relative to firstColumn in each range. Use axis columns to sum down rows or rows to sum across columns. Put the total last or set total to none. Inspect source fields with table_rows.",
	{
		...blockScope,
		columns: positions,
		axis: choice(["rows", "columns"], "columns"),
		blanks: choice(["unknown", "zero"], "unknown"),
		total: choice(["last", "none"], "last"),
		view: choice(["all", "incomplete", "different", "issues"], "all"),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const { columns, axis, blanks, total, view, skip, take } = a;
		const data = readBlock(pages, a, a.source, a.ranges, columns);
		const series = sumTable(data.rows, axis, blanks, total);
		const all = series.map(({ cells, ...result }, i) => {
			const unknown = cells.filter((c) => c.value === null && !c.assumedZero);
			const first = cells[0],
				last = cells.at(-1),
				index = axis === "rows" ? i + 1 : columns[i];
			assert(first && last && index);
			return {
				...result,
				index,
				first,
				last,
				unreadable: unknown.length,
				firstUnknown: unknown[0] ?? null,
				assumedZero: cells.filter((c) => c.assumedZero).length,
			};
		});
		const items = all.filter(
			(r) =>
				view === "all" ||
				r.status === view ||
				(view === "issues" &&
					(r.status === "incomplete" || r.status === "different")),
		);
		const end = skip + take;
		return {
			pages: data.pages,
			rows: data.rows.length,
			columns,
			axis,
			blanks,
			totalMode: total,
			...tableFormat(a),
			series: all.length,
			unreadable: all.reduce((n, s) => n + s.unreadable, 0),
			assumedZero: all.reduce((n, s) => n + s.assumedZero, 0),
			different: all.filter((r) => r.status === "different").length,
			incomplete: all.filter((r) => r.status === "incomplete").length,
			total: items.length,
			items: items.slice(skip, end),
			next: end < items.length ? end : null,
		};
	},
	(a) => {
		const n = rowCount(a.ranges, a.columns.length, Math.max(...a.columns));
		if (
			a.total === "last"
				? (a.axis === "rows" ? a.columns.length : n) < 2
				: a.view === "different"
		)
			throw new InputError();
	},
);
