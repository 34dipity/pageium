import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { approximateQuery } from "./normalized-spans.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";

interface Selection {
	query: string;
	edits: number;
	source: ReadingSource;
	skip: number;
	take: number;
}

export function approximatePassages(
	pages: Page[],
	{ query, edits, source, skip, take }: Selection,
) {
	const find = approximateQuery(query, edits);
	const ranked = [];
	let exact = 0;
	for (const page of readings(pages, source)) {
		const hit = find(page.text);
		if (!hit) continue;
		if (hit.edits === 0) exact++;
		ranked.push({ page, ...hit });
	}
	ranked.sort((a, b) => a.edits - b.edits);
	const hits = ranked
		.slice(skip, skip + take)
		.map(({ page, start, end, edits }) => ({
			...excerpt(page, start, end),
			edits,
			source: page.original === undefined ? "current" : source,
		}));
	return {
		total: ranked.length,
		exact,
		hits,
		next: skip + take < ranked.length ? skip + take : null,
	};
}
