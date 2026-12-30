import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { cite } from "./pages.mts";
import { firstToken, tokens } from "./terms.mts";

export function similar(
	pages: Page[],
	target: Pick<Page, "book" | "page">,
	width: number,
	min: number,
	skip: number,
	take: number,
) {
	const source = pages.find(
		(p) => p.book === target.book && p.page === target.page,
	);
	if (!source) throw new Error("Page unavailable");
	const terms = new Set(tokens(source.text, width));
	if (!terms.size) throw new Error("Choose a page with more text");
	const candidates = [];
	let documents = 1;
	for (const page of pages) {
		if (page === source) continue;
		const current = new Set(tokens(page.text, width));
		if (!current.size) continue;
		documents++;
		let shared = 0,
			example = "";
		for (const term of current) {
			if (!terms.has(term)) continue;
			shared++;
			if (!example) example = term;
		}
		if (shared < min) continue;
		const union = terms.size + current.size - shared;
		candidates.push({ page, example, shared, jaccard: shared / union });
	}
	candidates.sort((a, b) => b.jaccard - a.jaccard || b.shared - a.shared);
	const end = skip + take;
	const hits = candidates
		.slice(skip, end)
		.map(({ page, example, shared, jaccard }) => {
			const hit = firstToken(page.text, width, example);
			return {
				...excerpt(page, hit.start, hit.end),
				example,
				shared,
				jaccard,
			};
		});
	return {
		source: cite(source),
		terms: terms.size,
		documents,
		total: candidates.length,
		hits,
		next: end < candidates.length ? end : null,
	};
}
