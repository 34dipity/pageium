import assert from "node:assert/strict";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { cover } from "./cover.mts";
import { type Target, wordKey } from "./find-word.mts";
import { scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
import { sentences } from "./sentences.mts";
import { InputError } from "./tool.mts";

function sample(page: Page, words: Word[], positions: number[]) {
	const terms = positions.map((i) => {
		const w = words[i];
		assert(w);
		const { start, end, surface } = w;
		return { start, end, surface };
	});
	return {
		page,
		terms,
		span: Math.max(...positions) - Math.min(...positions) + 1,
	};
}

export function passages(
	pages: Page[],
	queries: string[],
	field: Target["field"],
	limit: number,
	skip: number,
	take: number,
) {
	const keys = queries.map((q) => wordKey(q.trim(), field));
	if (
		new Set(keys).size !== keys.length ||
		keys.some((q) => !q || /\s/u.test(q)) ||
		limit < keys.length
	)
		throw new InputError();
	const rows: ReturnType<typeof sample>[] = [];
	let matches = 0;
	const analysis = scan(pages, (p, words) => {
		let best: ReturnType<typeof sample> | undefined;
		for (const line of sentences(p.text, words)) {
			if (line.length < keys.length) continue;
			const positions = cover(
				line.map((w) => wordKey(w[field] ?? "", field)),
				keys,
			);
			if (!positions) continue;
			const hit = sample(p, line, positions);
			if (hit.span > limit) continue;
			matches++;
			if (!best || hit.span < best.span) best = hit;
		}
		if (best) rows.push(best);
	});
	rows.sort((a, b) => a.span - b.span);
	const end = skip + take;
	const hits = rows.slice(skip, end).map(({ page, terms, span }) => ({
		context: excerpt(
			page,
			Math.min(...terms.map((w) => w.start)),
			Math.max(...terms.map((w) => w.end)),
		),
		terms,
		span,
	}));
	return {
		analysis,
		matches,
		total: rows.length,
		next: end < rows.length ? end : null,
		hits,
	};
}
