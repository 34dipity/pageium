import { location, windowFields } from "./catalog.mts";
import { excerpt } from "./concordance.mts";
import { collect, type Page } from "./corpus.mts";
import { eraRows } from "./era-rows.mts";
import { choice } from "./fields.mts";
import { cite } from "./pages.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";
import { InputError, tool } from "./tool.mts";

type Row = ReturnType<typeof eraRows> extends Generator<infer R> ? R : never;
function sourceOf(page: Page, source: ReadingSource) {
	return page.original === undefined ? "current" : source;
}
function reference(label: Row["yearLabel"], source: ReadingSource) {
	if (!label) return null;
	const { page, line, start, match } = label;
	return {
		...cite(page),
		line,
		start,
		end: start + match.length,
		match,
		source: sourceOf(page, source),
	};
}
function event(row: Row, source: ReadingSource) {
	const { label, end, yearLabel, previous, ...date } = row;
	const { page, line, start, match } = label;
	return {
		...excerpt(page, start, end),
		...date,
		line,
		label: match,
		source: sourceOf(page, source),
		yearLabel: reference(yearLabel, source),
		previous: reference(previous, source),
	};
}

export const eraTimeline = tool(
	"era_timeline",
	"Read one era chronology in a page range. A row starts with an era year, era year and month, or month followed by an ideographic space. Check yearLabel for the printed source of a carried year.",
	{
		book: location.book,
		from: location.page,
		through: location.page,
		source: choice(["current", "original"], "current"),
		...windowFields,
	},
	async (a, library, signal) => {
		const { pages, coverage } = await collect(library, [a.book], signal);
		const selected = pages.filter(
			(p) => p.page >= a.from && p.page <= a.through,
		);
		const items = [];
		let total = 0;
		for (const row of eraRows(readings(selected, a.source))) {
			if (total++ >= a.skip && items.length < a.take)
				items.push(event(row, a.source));
		}
		const end = a.skip + a.take;
		return {
			source: a.source,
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
