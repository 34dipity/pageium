import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice } from "./fields.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";
import { onPages } from "./scope.mts";
import { timelineRows } from "./timeline-rows.mts";

type Row =
	ReturnType<typeof timelineRows> extends Generator<infer R> ? R : never;
export function citeEntry(page: Page, row: Row, source: ReadingSource) {
	return {
		...excerpt(page, row.start, row.end),
		...row,
		source: page.original === undefined ? "current" : source,
	};
}

export const timelineEntries = onPages(
	"timeline_entries",
	"Read Japanese chronology rows with printed year and section headings. Each row cites its own text and both headings. Check the scan before using the date.",
	{ source: choice(["current", "original"], "current") },
	(selection, a) => {
		const items = [];
		let total = 0,
			pages = 0;
		for (const page of readings(selection, a.source)) {
			let found = false;
			for (const row of timelineRows(page.text)) {
				if (!found) pages++;
				found = true;
				if (total++ >= a.skip && items.length < a.take)
					items.push(citeEntry(page, row, a.source));
			}
		}
		const next = a.skip + a.take < total ? a.skip + a.take : null;
		return { source: a.source, total, pages, items, next };
	},
);
