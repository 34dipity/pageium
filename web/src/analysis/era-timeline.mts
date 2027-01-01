import { fold } from "../page-text.mts";
import { location, windowFields } from "./catalog.mts";
import { excerpt } from "./concordance.mts";
import { collect, type Page } from "./corpus.mts";
import { eraRows, kinds } from "./era-rows.mts";
import { choice, integer, optional, query } from "./fields.mts";
import { cite } from "./pages.mts";
import { eras } from "./printed-dates.mts";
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
	"Read one era chronology in a page range. A row starts with an era year, era year and month, or month followed by an ideographic space. Check yearLabel for the printed source of a carried year. Filter by era, year, month, event text or kind. Counts precede the kind filter.",
	{
		book: location.book,
		from: location.page,
		through: location.page,
		source: choice(["current", "original"], "current"),
		era: optional(choice(eras)),
		year: optional(integer(1, 99)),
		month: optional(integer(1, 12)),
		query: optional(query),
		kind: choice(["all", ...kinds], "all"),
		...windowFields,
	},
	async (a, library, signal) => {
		const { pages, coverage } = await collect(library, [a.book], signal);
		const selected = pages.filter(
			(p) => p.page >= a.from && p.page <= a.through,
		);
		const phrase = fold(a.query ?? "");
		const counts = {
			printed: 0,
			carried: 0,
			missing: 0,
			invalid: 0,
			backward: 0,
		};
		const items = [];
		let total = 0,
			found = 0,
			last = 0;
		for (const row of eraRows(readings(selected, a.source))) {
			if (a.era !== undefined && a.era !== row.era) continue;
			if (a.year !== undefined && a.year !== row.year) continue;
			if (a.month !== undefined && a.month !== row.month) continue;
			const { page, start, match } = row.label;
			if (
				phrase &&
				!fold(page.text.slice(start + match.length, row.end)).includes(phrase)
			)
				continue;
			counts[row.kind]++;
			if (a.kind !== "all" && row.kind !== a.kind) continue;
			if (last !== page.page) found++;
			last = page.page;
			if (total++ >= a.skip && items.length < a.take)
				items.push(event(row, a.source));
		}
		const end = a.skip + a.take;
		return {
			source: a.source,
			total,
			pages: found,
			counts,
			items,
			next: end < total ? end : null,
			coverage: { ...coverage, selected: selected.length },
		};
	},
	(a) => {
		if (a.from > a.through) throw new InputError();
	},
);
