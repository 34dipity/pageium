import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";
import { readings } from "./reading-forms.mts";
import {
	type dateFields,
	type Row,
	selectedDate,
} from "./timeline-entries.mts";
import { timelineRows } from "./timeline-rows.mts";
import type { Args } from "./tool.mts";

interface Group {
	year: number;
	month: number;
	day: number;
	count: number;
	books: number;
	pages: number;
	last: Page;
	samples: { page: Page; row: Row }[];
}

export function sharedDates(
	selection: Page[],
	a: Args<typeof dateFields>,
	anchorBook?: string,
) {
	const dates = new Map<number, Group>();
	let entries = 0;
	for (const page of readings(selection, a.source)) {
		for (const row of timelineRows(page.text)) {
			const { year, month, day } = row;
			if (
				row.kind !== "day" ||
				month === null ||
				day === null ||
				!selectedDate(row, a)
			)
				continue;
			entries++;
			const key = year * 10000 + month * 100 + day;
			const group = dates.get(key);
			if (!group) {
				if (dates.size >= 50000) throw new AnalysisError("timeline");
				dates.set(key, {
					year,
					month,
					day,
					count: 1,
					books: 1,
					pages: 1,
					last: page,
					samples: [{ page, row }],
				});
				continue;
			}
			group.count++;
			if (group.last !== page) group.pages++;
			if (group.last.book !== page.book) {
				group.books++;
				if (page.book === anchorBook)
					group.samples = [{ page, row }, ...group.samples.slice(0, 1)];
				else if (group.samples.length === 1) group.samples.push({ page, row });
			}
			group.last = page;
		}
	}
	return { dates, entries };
}
