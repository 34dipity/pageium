import { readBlock } from "./block-rows.mts";
import { compareCells } from "./compare-cells.mts";
import { collect } from "./corpus.mts";
import { choice, optional } from "./fields.mts";
import { blockScope, ranges, rowCount, width } from "./table-blocks.mts";
import { tableFormat } from "./table-rows.mts";
import { InputError, tool } from "./tool.mts";

export const tableOverlap = tool(
	"table_overlap",
	"Compare exact printed fields in two sets of ranges with equal row counts. Set firstColumn per range and width for both. Returns differences and unknowns by default. Oversize and missing fields stay unknown. Set compareSource to compare readings.",
	{
		...blockScope,
		compare: ranges,
		compareSource: optional(choice(["current", "original"])),
		width,
		view: choice(["all", "issues", "different", "unknown"], "issues"),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const cols = Array.from({ length: a.width }, (_, i) => i + 1);
		const left = readBlock(pages, a, a.source, a.ranges, cols);
		const right = readBlock(
			pages,
			a,
			a.compareSource ?? a.source,
			a.compare,
			cols,
		);
		return {
			pages: left.pages,
			comparePages: right.pages,
			rows: left.rows.length,
			width: a.width,
			...tableFormat(a),
			...compareCells(left.rows, right.rows, a.view, a.skip, a.take),
		};
	},
	(a) => {
		if (
			rowCount(a.ranges, a.width, a.width) !==
			rowCount(a.compare, a.width, a.width)
		)
			throw new InputError();
	},
);
