import assert from "node:assert/strict";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { sequenceWindows } from "./sequence-windows.mts";
import { singleWord, type Target } from "./word-query.mts";

export function sequenceHits(
	pages: Page[],
	terms: string[],
	field: Target["field"],
	skip: number,
	take: number,
) {
	const keys = terms.map((term) => singleWord(term, field));
	const anchor = keys[0];
	assert(anchor);
	const hits: {
		context: ReturnType<typeof excerpt>;
		words: { surface: string; start: number; end: number }[];
	}[] = [];
	const books = new Set<string>();
	let found = 0,
		total = 0,
		last: Page | undefined;
	const analysis = sequenceWindows(
		pages,
		field,
		anchor,
		terms.length,
		(page, keysHere, words) => {
			if (keysHere.some((key, i) => key !== keys[i])) return;
			books.add(page.book);
			if (page !== last) found++;
			last = page;
			if (total++ < skip || hits.length >= take) return;
			const a = words[0],
				b = words.at(-1);
			assert(a && b);
			hits.push({
				context: excerpt(page, a.start, b.end),
				words: words.map(({ surface, start, end }) => ({
					surface,
					start,
					end,
				})),
			});
		},
	);
	return {
		analysis,
		field,
		terms: keys,
		total,
		pages: found,
		books: books.size,
		next: skip + take < total ? skip + take : null,
		hits,
	};
}
