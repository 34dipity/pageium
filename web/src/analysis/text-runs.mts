import { characterRuns, type RunPattern } from "./character-runs.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { clusters } from "./pages.mts";

export interface Options extends RunPattern {
	source: "current" | "original";
	skip: number;
	take: number;
}

export interface Hit {
	page: Page;
	start: number;
	end: number;
	length: number;
}
export function citeRun(
	{ page, start, end, length }: Hit,
	source: Options["source"],
) {
	const parts = clusters.segment(page.text);
	const left = parts.containing(start + 24);
	const right = parts.containing(end - 24);
	const from =
		right && right.index < end - 24
			? right.index + right.segment.length
			: end - 24;
	return {
		...excerpt(page, start, end, 24),
		source: page.original === undefined ? "current" : source,
		length,
		first: page.text.slice(start, Math.min(end, left?.index ?? end)),
		last: page.text.slice(Math.max(start, from), end),
	};
}
export function textRuns(pages: Page[], options: Options) {
	const { source, skip, take } = options;
	const books = new Set<string>();
	let total = 0,
		found = 0,
		characters = 0;
	let longest: Hit | null = null;
	const items = [];
	for (const p of pages) {
		const page =
			source === "original" && p.original !== undefined
				? { ...p, text: p.original }
				: p;
		let first = true;
		for (const run of characterRuns(page.text, options)) {
			if (first) {
				found++;
				books.add(page.book);
				first = false;
			}
			characters += run.length;
			if (!longest || run.length > longest.length) longest = { page, ...run };
			if (total++ < skip || items.length >= take) continue;
			items.push(citeRun({ page, ...run }, source));
		}
	}
	return {
		source,
		total,
		pages: found,
		books: books.size,
		characters,
		longest: longest && citeRun(longest, source),
		items,
		next: skip + take < total ? skip + take : null,
	};
}
