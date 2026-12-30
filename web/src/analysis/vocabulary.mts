import type { Page } from "./corpus.mts";
import { frequencies } from "./terms.mts";

const rate = (count: number, size: number) =>
	Math.round((100000000 * count) / size) / 100;
const alphabetical = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function vocabulary(
	pages: Page[],
	width: number,
	min: number,
	skip: number,
	take: number,
) {
	const { tokens, terms } = frequencies(pages, width);
	const ranks = Array.from(terms).filter(([, v]) => v.count >= min);
	ranks.sort(
		([a, x], [b, y]) =>
			y.count - x.count || y.pages - x.pages || alphabetical(a, b),
	);
	const end = skip + take;
	return {
		tokens,
		distinct: terms.size,
		total: ranks.length,
		next: end < ranks.length ? end : null,
		terms: ranks
			.slice(skip, end)
			.map(([term, v]) => ({ term, ...v, perMillion: rate(v.count, tokens) })),
	};
}

export function compare(
	pages: Page[],
	reference: Page[],
	width: number,
	min: number,
	skip: number,
	take: number,
) {
	const { tokens, terms } = frequencies(pages, width);
	const other = frequencies(reference, width);
	if (!tokens || !other.tokens) throw new Error("Both groups need text");
	const ranks = [];
	for (const [term, v] of terms) {
		if (v.count < min) continue;
		const count = other.terms.get(term)?.count ?? 0;
		const ratio =
			(v.count + 0.5) / (tokens + 1) / ((count + 0.5) / (other.tokens + 1));
		ranks.push({ term, v, count, logRatio: Math.log2(ratio) });
	}
	ranks.sort((x, y) => y.logRatio - x.logRatio || alphabetical(x.term, y.term));
	const end = skip + take;
	return {
		tokens,
		referenceTokens: other.tokens,
		total: ranks.length,
		next: end < ranks.length ? end : null,
		terms: ranks.slice(skip, end).map(({ term, v, count, logRatio }) => ({
			term,
			...v,
			perMillion: rate(v.count, tokens),
			reference: count,
			referencePerMillion: rate(count, other.tokens),
			referenceSample: other.terms.get(term)?.sample,
			logRatio,
		})),
	};
}
