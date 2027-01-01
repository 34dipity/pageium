import { location } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { choice, integer, optional } from "./fields.mts";
import { pageReading } from "./pages.mts";
import { unitSuffixes } from "./table-amounts.mts";
import { display, fields, type Layout, lines } from "./table-cells.mts";
import { tool } from "./tool.mts";

export const commaStyles = ["standard", "thousands", "decimal"] as const;
export const tableScope = {
	book: location.book,
	source: choice(["current", "original"], "current"),
	separator: choice(["ideographic", "space", "tab", "pipe"], "ideographic"),
	comma: choice(commaStyles, "standard"),
	kanji: choice(["digits", "units"], "digits"),
	negativeMark: choice(["none", "△", "▲"], "none"),
	suffix: optional(choice(unitSuffixes)),
	middleDot: optional(choice(["decimal"])),
};
export const layout = { ...tableScope, page: location.page };
export function tableFormat({
	separator,
	comma,
	kanji,
	negativeMark,
	suffix,
	middleDot,
}: Layout) {
	return { separator, comma, kanji, negativeMark, suffix, middleDot };
}

export const cellBudget = 128;
export const tableRows = tool(
	"table_rows",
	"Inspect one page by line and column, starting at 1. Use next as firstLine and nextColumn as firstColumn. Set comma for the ideographic comma, kanji to units for unit notation, and negativeMark for a specific leading triangle. Set suffix to require an exact unit on each amount. Set middleDot to decimal to read ・ as a decimal point.",
	{
		...layout,
		firstLine: integer(1, 32000001, 1),
		firstColumn: integer(1, 32000001, 1),
		take: integer(1, 20, 8),
		width: integer(1, 32, 8),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const { text, ...citation } = pageReading(
			pages,
			a.page,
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
		return { ...citation, ...tableFormat(a), rows, next };
	},
);
