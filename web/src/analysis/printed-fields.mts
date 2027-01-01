import assert from "node:assert/strict";
import type { Page } from "./corpus.mts";
import { pageReading } from "./pages.mts";
import { AnalysisError } from "./problems.mts";
import type { ReadingSource } from "./reading-forms.mts";
import { cellLimit } from "./table-amounts.mts";
import { fieldSpans, type Layout, lines } from "./table-cells.mts";

type Options = {
	from: number;
	through: number;
	source: ReadingSource;
	separator: Layout["separator"];
	width: number;
	columns: number[];
	skip: number;
	take: number;
};
type Row = {
	page: number;
	line: number;
	start: number;
	end: number;
	cells: { column: number; start: number; end: number }[];
};
type Group = { values: string[]; first: Row; count: number };

export function printedFields(selection: Page[], a: Options) {
	const { from, through, source, separator, width, columns, skip, take } = a;
	const pages = [];
	const groups = new Map<string, Group>();
	const excluded = { narrow: 0, wide: 0, long: 0 };
	let rows = 0,
		scanned = 0;
	for (let page = from; page <= through; page++) {
		const { text, ...citation } = pageReading(
			selection,
			page,
			source === "original",
		);
		pages.push(citation);
		for (const line of lines(text)) {
			if (++scanned > 8192) throw new AnalysisError("tableLines");
			const { count, found } = fieldSpans(text, line, columns, separator);
			const reason =
				count < width
					? "narrow"
					: count > width
						? "wide"
						: [...found.values()].some((c) => c.end - c.start > cellLimit)
							? "long"
							: null;
			if (reason) {
				excluded[reason]++;
				continue;
			}
			rows++;
			const cells = columns.map((c) => {
				const cell = found.get(c);
				assert(cell);
				return cell;
			});
			const values = cells.map((c) => text.slice(c.start, c.end));
			const row = { page, ...line, cells };
			const key = JSON.stringify(values);
			const group = groups.get(key);
			if (group) group.count++;
			else groups.set(key, { values, count: 1, first: row });
		}
	}
	const items = [...groups.values()].sort((l, r) => r.count - l.count);
	const end = skip + take;
	return {
		pages,
		separator,
		width,
		columns,
		rows,
		excluded,
		total: items.length,
		items: items.slice(skip, end),
		next: end < items.length ? end : null,
	};
}
