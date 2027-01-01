import { location, windowFields } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { choice, type Field, integer, optional } from "./fields.mts";
import { printedFields, spellingLimit } from "./printed-fields.mts";
import { positions, width } from "./table-blocks.mts";
import { delimiters } from "./table-cells.mts";
import { tableScope } from "./table-rows.mts";
import { InputError, tool } from "./tool.mts";

const columns: Field<number[]> = {
	schema: { ...positions.schema, maxItems: 4, items: width.schema },
	accepts: (v): v is number[] =>
		Array.isArray(v) &&
		v.length <= 4 &&
		positions.accepts(v) &&
		v.every(width.accepts),
};
const values: Field<string[]> = {
	schema: {
		type: "array",
		minItems: 1,
		maxItems: 4,
		items: { type: "string", maxLength: spellingLimit },
	},
	accepts: (v): v is string[] =>
		Array.isArray(v) &&
		v.length > 0 &&
		v.length <= 4 &&
		Array.from(v).every(
			(s) =>
				typeof s === "string" &&
				s.length <= spellingLimit &&
				!/[\r\n\u2028\u2029\p{Cs}]/u.test(s),
		),
};

export const tablePatterns = tool(
	"table_patterns",
	"Count exact combinations of one to four columns across up to 64 consecutive pages and 8,192 lines. Set width to the exact field count. Fields can have up to 128 UTF-16 units. Empty fields and spaces matter. Use values in column order to trace matching rows, or set view to rows or excluded to inspect lines. Use next as skip.",
	{
		book: location.book,
		from: location.page,
		through: location.page,
		source: tableScope.source,
		separator: tableScope.separator,
		width: integer(2, 128),
		columns,
		values: optional(values),
		view: optional(choice(["groups", "rows", "excluded"])),
		...windowFields,
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		return printedFields(pages, a);
	},
	(a) => {
		if (
			a.from > a.through ||
			a.through - a.from >= 64 ||
			a.columns.some((c) => c > a.width)
		)
			throw new InputError();
		if (
			a.values &&
			((a.view !== undefined && a.view !== "rows") ||
				a.values.length !== a.columns.length ||
				a.values.some((s) => s.includes(delimiters[a.separator])))
		)
			throw new InputError();
	},
);
