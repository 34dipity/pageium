import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice, integer, optional, query } from "./fields.mts";
import { approximateQuery } from "./normalized-spans.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";
import { onPages } from "./scope.mts";
import { InputError } from "./tool.mts";

interface Selection {
	at?: number;
	query: string;
	edits: number;
	source: ReadingSource;
	skip: number;
	take: number;
}

export function approximatePassages(
	pages: Page[],
	{ query, edits, source, skip, take, at }: Selection,
) {
	const find = approximateQuery(query, edits, at);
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

export const approximate = onPages(
	"approximate_passages",
	"Find the closest normalized passage on each page within 0 to 3 edits. Use more than twice the edit limit in code points. Set at for a UTF-16 position inside the result on one page. Check the cited text before correcting OCR.",
	{
		query,
		edits: integer(0, 3, 1),
		at: optional(integer(0, 31999999)),
		source: choice(["current", "original"], "current"),
	},
	approximatePassages,
	(a) => {
		if (a.at !== undefined && (a.books?.length !== 1 || a.from !== a.through))
			throw new InputError();
		approximateQuery(a.query, a.edits, a.at);
	},
);
