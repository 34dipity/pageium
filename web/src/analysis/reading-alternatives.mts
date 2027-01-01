import type { Page } from "./corpus.mts";
import { integer } from "./fields.mts";
import { AnalysisError } from "./problems.mts";
import {
	type ReadingBoundary,
	readingBoundary,
} from "./reading-boundaries.mts";
import { alternatives, aroundReading, type Span } from "./reading-contexts.mts";
import {
	citedReading,
	comparison,
	type ReadingSource,
	readings,
} from "./reading-forms.mts";
import type { ReadingLayout } from "./reading-layout.mts";
import { onPages } from "./scope.mts";

interface Count {
	count: number;
	pages: number;
	first: Page;
	last: Page;
	at: Span;
}
interface Context {
	left: string;
	right: string;
	observed: Count;
	forms: Map<string, Count>;
}

function occurrence(page: Page, at: Span): Count {
	return { count: 1, pages: 1, first: page, last: page, at };
}
function add(c: Count, page: Page) {
	c.count++;
	if (c.last !== page) c.pages++;
	c.last = page;
}
function example(form: string, c: Count, source: ReadingSource) {
	return {
		form,
		count: c.count,
		pages: c.pages,
		sample: citedReading(c.first, c.at, source),
	};
}
export function observed(
	pages: Page[],
	reading: string,
	width: number,
	layout: ReadingLayout = "inline",
	boundary: ReadingBoundary = "letters",
) {
	const pairs = new Map<string, Map<string, Context>>();
	let occurrences = 0,
		found = 0,
		contexts = 0;
	for (const p of pages) {
		let seen = false;
		for (const { left, right, at } of aroundReading(
			p.text,
			reading,
			width,
			layout,
			undefined,
			boundary,
		)) {
			occurrences++;
			if (!seen) found++;
			seen = true;
			const rights = pairs.get(left) ?? new Map<string, Context>();
			const context = rights.get(right);
			if (context) add(context.observed, p);
			else {
				if (++contexts > 50000) throw new AnalysisError("scope");
				rights.set(right, {
					left,
					right,
					observed: occurrence(p, at),
					forms: new Map(),
				});
				pairs.set(left, rights);
			}
		}
	}
	return { pairs, occurrences, contexts, pages: found };
}
export const readingAlternatives = onPages(
	"reading_alternatives",
	"Compare literal readings between Japanese letters. Set boundary to punctuation for one adjacent punctuation mark in place of a letter. Choose wrapped for a single break beside the literal or all for both layouts. By default, count alternative forms on other pages for each context. Check both scans.",
	{
		...comparison,
		boundary: readingBoundary,
		width: integer(1, 4, 2),
		gap: integer(0, 4, 3),
		minPages: integer(1, 100000, 2),
	},
	(selection, a) => {
		const pages = readings(selection, a.source);
		const { pairs, ...summary } = observed(
			pages,
			a.reading,
			a.width,
			a.layout,
			a.boundary,
		);

		const rows: { context: Context; form: string; value: Count }[] = [];
		for (const { context, form, at, page } of alternatives(pages, a, pairs)) {
			const entry = context.forms.get(form);
			if (entry) add(entry, page);
			else {
				if (rows.length >= 50000) throw new AnalysisError("scope");
				const value = occurrence(page, at);
				context.forms.set(form, value);
				rows.push({ context, form, value });
			}
		}
		const ranked = rows
			.filter((r) => r.value.pages >= a.minPages)
			.sort(
				(x, y) =>
					y.value.pages - x.value.pages || y.value.count - x.value.count,
			);
		const end = a.skip + a.take;
		const items = ranked.slice(a.skip, end).map(({ context, form, value }) => ({
			left: context.left,
			right: context.right,
			observed: example(a.reading, context.observed, a.source),
			alternative: example(form, value, a.source),
		}));
		return {
			source: a.source,
			evidence: a.evidence,
			...summary,
			total: ranked.length,
			next: end < ranked.length ? end : null,
			items,
		};
	},
);
