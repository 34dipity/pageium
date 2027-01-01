import assert from "node:assert/strict";
import { readBlock } from "./block-rows.mts";
import { collect } from "./corpus.mts";
import { choice, integer, optional } from "./fields.mts";
import { decimal, fractionPlaces, roundedRatio } from "./table-amounts.mts";
import { blockScope, rowCount, width } from "./table-blocks.mts";
import { display } from "./table-cells.mts";
import { commaStyles, tableFormat } from "./table-rows.mts";
import { InputError, tool } from "./tool.mts";

const { suffix, ...scope } = blockScope;
export const tableRatios = tool(
	"table_ratios",
	"Compare a printed rate or average with numerator divided by denominator in each row. Select three distinct columns starting at 1 relative to firstColumn. Choose scale (1 for averages, 100 for percentages), decimal places and rounding. Nearest rounds ties away from zero. Truncate rounds toward zero. Set each suffix separately. Use next as skip.",
	{
		...scope,
		numerator: width,
		denominator: width,
		printed: width,
		numeratorSuffix: suffix,
		denominatorSuffix: suffix,
		printedSuffix: suffix,
		printedComma: optional(choice(commaStyles)),
		scale: integer(1, 10000),
		places: integer(0, fractionPlaces),
		rounding: choice(["nearest", "truncate"]),
		view: choice(
			["all", "matched", "incomplete", "different", "issues"],
			"all",
		),
	},
	async (a, source, signal) => {
		const { book, source: reading, ranges, view, skip, take, ...options } = a;
		const { printedComma = a.comma, scale, places, rounding } = a;
		const { pages } = await collect(source, [book], signal);
		const format = tableFormat(a);
		const columnFormats = [
			{ ...format, suffix: a.numeratorSuffix },
			{ ...format, suffix: a.denominatorSuffix },
			{ ...format, suffix: a.printedSuffix, comma: printedComma },
		];
		const data = readBlock(
			pages,
			{ ...format, columnFormats },
			reading,
			ranges,
			[a.numerator, a.denominator, a.printed],
		);
		const rows = data.rows.map(({ page, line, cells }) => {
			const [n, d, p] = cells;
			assert(n && d && p);
			const value = roundedRatio(n.units, d.units, scale, places, rounding);
			const delta = value === null || p.units === null ? null : value - p.units;
			return {
				page,
				line,
				numerator: display(n),
				denominator: display(d),
				printed: display(p),
				zeroDenominator: d.units === 0n,
				calculated: value === null ? null : decimal(value),
				difference: delta === null ? null : decimal(delta),
				status:
					delta === null
						? "incomplete"
						: delta === 0n
							? "matched"
							: "different",
			};
		});
		const items = rows.filter(
			(r) =>
				view === "all" ||
				view === r.status ||
				(view === "issues" && r.status !== "matched"),
		);
		const end = skip + take;
		return {
			pages: data.pages,
			...options,
			printedComma,
			rows: rows.length,
			matched: rows.filter((r) => r.status === "matched").length,
			different: rows.filter((r) => r.status === "different").length,
			incomplete: rows.filter((r) => r.status === "incomplete").length,
			zeroDenominators: rows.filter((r) => r.zeroDenominator).length,
			total: items.length,
			items: items.slice(skip, end),
			next: end < items.length ? end : null,
		};
	},
	(a) => {
		const cols = [a.numerator, a.denominator, a.printed];
		if (new Set(cols).size !== 3) throw new InputError();
		rowCount(a.ranges, cols.length, Math.max(...cols));
	},
);
