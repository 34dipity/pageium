import { location } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { choice, integer } from "./fields.mts";
import { readPage } from "./pages.mts";
import { display, fields, lines } from "./table-cells.mts";
import { tool } from "./tool.mts";

export const layout = {
	...location,
	source: choice(["current", "original"], "current"),
	separator: choice(["ideographic", "space", "tab", "pipe"], "ideographic"),
	comma: choice(["standard", "thousands", "decimal"], "standard"),
};
export const cellBudget = 128;
export const tableRows = tool(
	"table_rows",
	"Inspect one page by line and column, starting at 1. Use next as firstLine and nextColumn as firstColumn. Set comma to interpret the ideographic comma.",
	{
		...layout,
		firstLine: integer(1, 32000001, 1),
		firstColumn: integer(1, 32000001, 1),
		take: integer(1, 20, 8),
		width: integer(1, 32, 8),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const { text, ...citation } = readPage(
			pages,
			a.page,
			0,
			32000000,
			a.source === "original",
		);
		const columns = Array.from(
			{ length: a.width },
			(_, i) => a.firstColumn + i,
		);
		const limit = Math.min(a.take, Math.floor(cellBudget / a.width));
		const rows = [];
		let next: number | null = null;
		for (const line of lines(text)) {
			if (line.line < a.firstLine) continue;
			if (rows.length === limit) {
				next = line.line;
				break;
			}
			const { cells, ...row } = fields(text, line, columns, a);
			const after = a.firstColumn + a.width;
			rows.push({
				...row,
				cells: cells.filter((c) => c.column <= row.count).map(display),
				nextColumn: after <= row.count ? after : null,
			});
		}
		return { ...citation, separator: a.separator, comma: a.comma, rows, next };
	},
);
