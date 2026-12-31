import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { type Filter, type NameCounts, reclassified } from "./name-counts.mts";
import type { Name } from "./name-parts.mts";
export interface Options extends Filter {
	mode: "single" | "joined";
	skip: number;
	take: number;
}
export const spelling = (q: string, mode: Options["mode"]) =>
	mode === "joined" ? q.replace(/[\t\p{Zs}]/gu, "") : q;
export function sample(page: Page, n: Name) {
	return {
		...excerpt(page, n.start, n.end),
		basis: reclassified(n) ? "joinedSpelling" : "page",
		parts: n.parts.map(
			({ start, end, surface, reading, subtype, subtype2, subtype3 }) => ({
				start,
				end,
				surface,
				reading,
				subtype,
				subtype2,
				subtype3,
			}),
		),
	};
}
export function results(
	counts: NameCounts,
	a: Options & { min: number; minInterpretations?: number },
) {
	const query = a.query && spelling(a.query, a.mode);
	const rows = counts
		.ranked({ ...a, query }, a.min)
		.filter((r) => r.interpretations >= (a.minInterpretations ?? 1));
	const end = a.skip + a.take;
	return {
		total: rows.length,
		next: end < rows.length ? end : null,
		items: rows.slice(a.skip, end).map((r) => ({
			term: r.name.term,
			kind: r.name.kind,
			role: r.name.role,
			count: r.count,
			reclassified: r.reclassified,
			books: r.books.size,
			pages: r.pages,
			interpretations: r.interpretations,
			sample: sample(r.page, r.name),
			anchor: r.anchor
				? {
						...sample(r.page, r.anchor),
						kind: r.anchor.kind,
						role: r.anchor.role,
					}
				: undefined,
		})),
	};
}
