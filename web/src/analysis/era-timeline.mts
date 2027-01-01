import { location, windowFields } from "./catalog.mts";
import { excerpt } from "./concordance.mts";
import { collect } from "./corpus.mts";
import { eraRows } from "./era-rows.mts";
import { InputError, tool } from "./tool.mts";

export const eraTimeline = tool(
	"era_timeline",
	"Read printed era labels and events from a page range in one book.",
	{
		book: location.book,
		from: location.page,
		through: location.page,
		...windowFields,
	},
	async (a, library, signal) => {
		const { pages, coverage } = await collect(library, [a.book], signal);
		const selected = pages.filter(
			(p) => p.page >= a.from && p.page <= a.through,
		);
		const items = [];
		let total = 0;
		for (const { label, end, kind, month, year, era } of eraRows(selected)) {
			const { page, start, line, match } = label;
			if (total++ >= a.skip && items.length < a.take)
				items.push({
					...excerpt(page, start, end),
					line,
					label: match,
					kind,
					month,
					year,
					era,
				});
		}
		const end = a.skip + a.take;
		return {
			total,
			items,
			next: end < total ? end : null,
			coverage: { ...coverage, selected: selected.length },
		};
	},
	(a) => {
		if (a.from > a.through) throw new InputError();
	},
);
