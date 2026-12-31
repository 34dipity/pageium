import { collect } from "./corpus.mts";
import { choice, type Field, integer, optional } from "./fields.mts";
import { sumTable } from "./sum-table.mts";
import { cellBudget, layout } from "./table-rows.mts";
import { selectRows } from "./table-selection.mts";
import { InputError, tool } from "./tool.mts";

const index = integer(1, 32000001);
const positions: Field<number[]> = {
	schema: {
		type: "array",
		items: index.schema,
		uniqueItems: true,
		minItems: 1,
		maxItems: 32,
	},
	accepts: (v): v is number[] =>
		Array.isArray(v) &&
		v.length > 0 &&
		v.length <= 32 &&
		Array.from(v).every(index.accepts) &&
		new Set(v).size === v.length,
};

export const tableTotals = tool(
	"table_totals",
	"Sum rows across columns or columns across lines from table_rows. Select up to 128 fields. Put the printed total last in each series or set total to none to sum all terms. Set nextLines for the following page. Use totalColumns if the total row uses different columns. The difference is the sum minus the printed total.",
	{
		...layout,
		lines: positions,
		nextLines: optional(positions),
		columns: positions,
		totalColumns: optional(positions),
		total: choice(["last", "none"], "last"),
		axis: choice(["rows", "columns"], "rows"),
		blanks: choice(["unknown", "zero"], "unknown"),
	},
	async (a, source, signal) => {
		const data = await collect(source, [a.book], signal);
		const { pages, rows } = selectRows(data.pages, a);
		const { axis, total, blanks, separator, comma } = a;
		return {
			pages,
			axis,
			total,
			blanks,
			separator,
			comma,
			series: sumTable(rows, axis, blanks, total),
		};
	},
	(a) => {
		const n = a.lines.length + (a.nextLines?.length ?? 0);
		const width = a.columns.length;
		if (
			n > 32 ||
			(a.totalColumns &&
				(a.total === "none" ||
					a.axis !== "columns" ||
					a.totalColumns.length !== width)) ||
			n * width > cellBudget ||
			(a.total === "last" && (a.axis === "rows" ? width : n) < 2) ||
			(a.nextLines && a.page === 100000)
		)
			throw new InputError();
	},
);
