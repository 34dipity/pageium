import { book, bookLimit, integer, optional } from "./fields.mts";
import { onPages } from "./scope.mts";
import { sharedDates } from "./shared-dates.mts";
import { citeEntry, dateFields } from "./timeline-entries.mts";
import { InputError } from "./tool.mts";

export const timelineOverlap = onPages(
	"timeline_overlap",
	"Find complete dates in Japanese chronologies from different books. Set anchorBook to require a book and cite its row first. Use timeline_entries with the year, month and day to check all rows. A shared date can refer to different events.",
	{
		...dateFields,
		minBooks: integer(2, bookLimit, 2),
		anchorBook: optional(book),
	},
	(selection, a) => {
		const { dates, entries } = sharedDates(selection, a, a.anchorBook);
		const qualified = [];
		let matchedEntries = 0;
		for (const [key, g] of dates) {
			if (g.books < a.minBooks) continue;
			if (a.anchorBook && g.samples[0]?.page.book !== a.anchorBook) continue;
			matchedEntries += g.count;
			qualified.push({ key, group: g });
		}
		qualified.sort((x, y) => x.key - y.key);
		const end = a.skip + a.take;
		const items = [];
		for (const { group: g } of qualified.slice(a.skip, end)) {
			const { year, month, day, books, pages, count } = g;
			const samples = g.samples.map(({ page, row }) =>
				citeEntry(page, row, a.source),
			);
			items.push({ year, month, day, books, pages, count, samples });
		}
		return {
			source: a.source,
			entries,
			dates: dates.size,
			matchedEntries,
			total: qualified.length,
			items,
			next: end < qualified.length ? end : null,
		};
	},
	({ anchorBook, books }) => {
		if (anchorBook && books && !books.includes(anchorBook))
			throw new InputError();
	},
);
