import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { matches, phrase } from "./matches.mts";
import { tokens } from "./terms.mts";

import { InputError } from "./tool.mts";
export function rank(
	pages: Page[],
	query: string,
	width: number,
	skip: number,
	take: number,
) {
	const wanted = new Set(tokens(query, width));
	if (!wanted.size || wanted.size > 40)
		throw new InputError("Use 1 to 40 distinct query terms");
	let documents = 0,
		total = 0;
	const df = new Map<string, number>();
	const candidates = [];
	for (const page of pages) {
		const counts = new Map<string, number>();
		let length = 0;
		for (const term of tokens(page.text, width)) {
			length++;
			if (wanted.has(term)) counts.set(term, (counts.get(term) ?? 0) + 1);
		}
		if (!length) continue;
		documents++;
		total += length;
		if (!counts.size) continue;
		for (const term of counts.keys()) df.set(term, (df.get(term) ?? 0) + 1);
		candidates.push({ page, counts, length });
	}
	const idf = (term: string) =>
		Math.log((documents + 1) / ((df.get(term) ?? 0) + 0.5));
	const ranked = candidates.map(({ page, length, counts }) => {
		const k = 1.2 * (0.25 + (0.75 * length * documents) / total);
		let score = 0;
		for (const [term, n] of counts) score += (idf(term) * 2.2 * n) / (n + k);
		return {
			page,
			score,
			matched: Array.from(counts.keys()).sort((a, b) => idf(b) - idf(a)),
		};
	});
	ranked.sort((a, b) => b.score - a.score);
	const end = skip + take;
	const hits = ranked.slice(skip, end).map(({ page, matched, score }) => {
		const first = matched[0] ?? "";
		const hit = matches(page.text, phrase(first, "normalized")).next().value;
		return {
			...excerpt(page, hit?.start ?? 0, hit?.end ?? 0, 88),
			matched,
			score,
		};
	});
	return {
		documents,
		total: ranked.length,
		next: end < ranked.length ? end : null,
		hits,
	};
}
