import { fold } from "../page-text.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice, integer, optional, query } from "./fields.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";
import { onPages } from "./scope.mts";
import { labelKinds } from "./timeline-label.mts";
import { timelineRows } from "./timeline-rows.mts";
import type { Args } from "./tool.mts";

export type Row =
	ReturnType<typeof timelineRows> extends Generator<infer R> ? R : never;
export function citeEntry(page: Page, row: Row, source: ReadingSource) {
	return {
		...excerpt(page, row.start, row.end),
		...row,
		source: page.original === undefined ? "current" : source,
	};
}

export const dateFields = {
	source: choice(["current", "original"], "current"),
	year: optional(integer(1000, 9999)),
	month: optional(integer(1, 12)),
	day: optional(integer(1, 31)),
};
export function selectedDate(row: Row, a: Args<typeof dateFields>) {
	return (
		(a.year === undefined || row.year === a.year) &&
		(a.month === undefined || row.month === a.month) &&
		(a.day === undefined || row.day === a.day)
	);
}

export const timelineEntries = onPages(
	"timeline_entries",
	"Read Japanese chronology rows with printed year and section headings. Query the event text or filter by section, date and label kind. Counts precede the kind filter. Check the scan before using the date.",
	{
		...dateFields,
		kind: choice(["all", ...labelKinds], "all"),
		query: optional(query),
		section: optional(query),
	},
	(selection, a) => {
		const items = [];
		const phrase = fold(a.query ?? ""),
			section = fold(a.section ?? "");
		const counts = { day: 0, month: 0, range: 0, unclear: 0, invalid: 0 };
		let total = 0,
			pages = 0;
		for (const page of readings(selection, a.source)) {
			let found = false;
			for (const row of timelineRows(page.text)) {
				if (!selectedDate(row, a)) continue;
				if (section && !fold(row.section.match).includes(section)) continue;
				if (
					phrase &&
					!fold(
						page.text.slice(row.start + row.label.length, row.end),
					).includes(phrase)
				)
					continue;
				counts[row.kind]++;
				if (a.kind !== "all" && a.kind !== row.kind) continue;
				if (!found) pages++;
				found = true;
				if (total++ >= a.skip && items.length < a.take)
					items.push(citeEntry(page, row, a.source));
			}
		}
		const next = a.skip + a.take < total ? a.skip + a.take : null;
		return { source: a.source, total, pages, counts, items, next };
	},
);
