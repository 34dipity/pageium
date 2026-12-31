import assert from "node:assert/strict";
import type { Page } from "./corpus.mts";
import { cite } from "./pages.mts";
import { AnalysisError } from "./problems.mts";
import { sequenceWindows } from "./sequence-windows.mts";
import type { Target } from "./word-query.mts";

interface Options extends Pick<Target, "field" | "query"> {
	width: number;
	min: number;
	skip: number;
	take: number;
}
function row(page: Page, terms: string[], start: number, end: number) {
	return {
		terms,
		count: 0,
		pages: 0,
		books: new Set<string>(),
		last: undefined as Page | undefined,
		sample: { ...cite(page), start, end },
	};
}
export function wordSequences(
	pages: Page[],
	{ query, field, width, min, skip, take }: Options,
) {
	const groups = new Map<string, ReturnType<typeof row>>();
	let matches = 0,
		units = 0;
	const analysis = sequenceWindows(
		pages,
		field,
		query,
		width,
		(page, terms, words) => {
			matches++;
			const key = JSON.stringify(terms);
			let entry = groups.get(key);
			if (!entry) {
				units += key.length;
				if (groups.size >= 100000 || units > 8000000)
					throw new AnalysisError("scope");
				const a = words[0],
					b = words.at(-1);
				assert(a && b);
				entry = row(page, terms, a.start, b.end);
				groups.set(key, entry);
			}
			entry.count++;
			entry.books.add(page.book);
			if (page !== entry.last) entry.pages++;
			entry.last = page;
		},
	);
	const ranked = Array.from(groups.values())
		.filter((g) => g.count >= min)
		.sort(
			(a, b) =>
				b.count - a.count || b.pages - a.pages || b.books.size - a.books.size,
		);
	const end = skip + take;
	return {
		analysis,
		field,
		matches,
		distinct: groups.size,
		total: ranked.length,
		next: end < ranked.length ? end : null,
		sequences: ranked
			.slice(skip, end)
			.map(({ books, last: _, ...v }) => ({ ...v, books: books.size })),
	};
}
