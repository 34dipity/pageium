import assert from "node:assert/strict";
import { isRelated, rankPages } from "../related-pages.mts";
import { excerpt } from "./concordance.mts";
import { passageSpan } from "./passage-span.mts";
import { checkVectors, type Indexed } from "./vectors.mts";

export type Ranking = "hybrid" | "nearest";

export function semantic(
	pages: Indexed[],
	question: string,
	vector: Float32Array,
	skip: number,
	take: number,
	ranking: Ranking = "hybrid",
) {
	checkVectors(vector, 1);
	const nearest = ranking === "nearest";
	const ranked = rankPages(nearest ? null : question, vector, pages).filter(
		(hit) => nearest || isRelated(question, hit),
	);
	const end = skip + take;
	const hits = ranked.slice(skip, end).map((hit) => {
		const row = pages[hit.index];
		assert(row);
		const { page } = row;
		const { start, end } = passageSpan(page.text, hit.character, hit.passage);
		return {
			context: excerpt(page, start, end),
			similarity: hit.meaning,
			score: hit.score,
			meetsThreshold: isRelated(question, hit),
		};
	});
	return { total: ranked.length, next: end < ranked.length ? end : null, hits };
}
