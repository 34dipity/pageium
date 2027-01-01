import type { Page } from "./corpus.mts";
import { type DigitFilter, digitSpans } from "./digit-spans.mts";
import { AnalysisError } from "./problems.mts";
import type { Span } from "./reading-contexts.mts";
import {
	citedReading,
	type ReadingSource,
	readings,
} from "./reading-forms.mts";
import type { ReadingLayout } from "./reading-layout.mts";

interface Group {
	left: string;
	digits: string;
	right: string;
	count: number;
	pages: number;
	last: Page;
	sample: { page: Page; at: Span };
}

export function digitContexts(
	pages: Page[],
	digits: string | undefined,
	skip: number,
	take: number,
	layout: ReadingLayout = "inline",
	filter: Pick<DigitFilter, "neighbors" | "left" | "right"> & {
		source?: ReadingSource;
	} = {},
) {
	const rows = new Map<string, Group>();
	let occurrences = 0,
		matched = 0;
	const source = filter.source ?? "current";
	const selection = { ...filter, layout, digits };
	for (const page of readings(pages, source)) {
		let found = false;
		for (const { left, right, pattern, at, digits: token } of digitSpans(
			page.text,
			selection,
		)) {
			occurrences++;
			if (!found) matched++;
			found = true;
			const row = rows.get(pattern);
			if (row) {
				row.count++;
				if (row.last !== page) row.pages++;
				row.last = page;
			} else {
				if (rows.size >= 50000) throw new AnalysisError("scope");

				rows.set(pattern, {
					left,
					right,
					digits: token,
					count: 1,
					pages: 1,
					last: page,
					sample: { page, at },
				});
			}
		}
	}
	const ordered = [...rows].sort(
		([, a], [, b]) => b.pages - a.pages || b.count - a.count,
	);
	const items = ordered
		.slice(skip, skip + take)
		.map(([pattern, { left, digits, right, sample, pages, count }]) => ({
			pattern,
			left,
			digits,
			right,
			pages,
			count,
			sample: citedReading(sample.page, sample.at, source),
		}));
	return {
		total: rows.size,
		pages: matched,
		occurrences,
		items,
		next: skip + take < rows.size ? skip + take : null,
	};
}

export function digitHits(
	pages: Page[],
	a: DigitFilter & { source: ReadingSource; skip: number; take: number },
) {
	const items = [];
	let matched = 0,
		total = 0;
	for (const page of readings(pages, a.source)) {
		let found = false;
		for (const row of digitSpans(page.text, a)) {
			if (!found) matched++;
			found = true;
			if (total >= a.skip && items.length < a.take) {
				const { at, ...fields } = row;
				items.push({ ...fields, ...citedReading(page, at, a.source) });
			}
			total++;
		}
	}
	return {
		total,
		pages: matched,
		items,
		next: a.skip + a.take < total ? a.skip + a.take : null,
	};
}
