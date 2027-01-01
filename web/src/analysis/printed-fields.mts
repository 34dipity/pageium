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
	values?: string[] | undefined;
	view?: "groups" | "rows" | "excluded" | undefined;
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
	const view = a.view ?? (a.values ? "rows" : "groups");
	const pages = [],
		matches = [],
		rejected = [];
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
				if (view === "excluded")
					rejected.push({ page, ...line, width: count, reason });
				continue;
			}
			rows++;
			if (view === "excluded") continue;
			const cells = columns.map((c) => {
				const cell = found.get(c);
				assert(cell);
				return cell;
			});
			const values = cells.map((c) => text.slice(c.start, c.end));
			const row = { page, ...line, cells };
			if (view === "rows") {
				if (!a.values || a.values.every((v, i) => values[i] === v))
					matches.push({ ...row, values });
				continue;
			}
			const key = JSON.stringify(values);
			const group = groups.get(key);
			if (group) group.count++;
			else groups.set(key, { values, count: 1, first: row });
		}
	}
	const items =
		view === "groups"
			? [...groups.values()].sort((l, r) => r.count - l.count)
			: view === "rows"
				? matches
				: rejected;
	const end = skip + take;
	return {
		pages,
		separator,
		width,
		columns,
		view,
		rows,
		excluded,
		total: items.length,
		items: items.slice(skip, end),
		next: end < items.length ? end : null,
	};
}
