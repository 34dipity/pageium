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
function row(page: Page, key: string, start: number, end: number) {
	return {
		key,
		first: page,
		start,
		end,
		books: undefined as Set<string> | undefined,
		last: undefined as Page | undefined,
		count: 0,
		pages: 0,
	};
}
function summarize({
	key,
	first,
	start,
	end,
	books,
	count,
	pages,
}: ReturnType<typeof row>) {
	return {
		terms: key.split(" "),
		count,
		pages,
		books: books?.size ?? 1,
		sample: { ...cite(first), start, end },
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
			const key = terms.join(" ");
			let entry = groups.get(key);
			if (!entry) {
				units += key.length;
				if (groups.size >= 1_250_000 || units > 24_000_000)
					throw new AnalysisError("scope");
				const a = words[0],
					b = words.at(-1);
				assert(a && b);
				entry = row(page, key, a.start, b.end);
				groups.set(key, entry);
			}
			entry.count++;
			if (page.book !== entry.first.book) {
				entry.books ??= new Set([entry.first.book]);
				entry.books.add(page.book);
			}
			if (page !== entry.last) entry.pages++;
			entry.last = page;
		},
	);
	const ranked = Array.from(groups.values())
		.filter((g) => g.count >= min)
		.sort(
			(a, b) =>
				b.count - a.count ||
				b.pages - a.pages ||
				(b.books?.size ?? 1) - (a.books?.size ?? 1),
		);
	const end = skip + take;
	return {
		analysis,
		field,
		matches,
		distinct: groups.size,
		total: ranked.length,
		next: end < ranked.length ? end : null,
		sequences: ranked.slice(skip, end).map(summarize),
	};
}
