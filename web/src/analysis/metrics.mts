import { associations } from "./association.mts";
import { windowFields } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { books, integer, query } from "./fields.mts";
import { onPages } from "./scope.mts";
import { mode, width } from "./search.mts";
import { InputError, tool } from "./tool.mts";
import { compare, vocabulary } from "./vocabulary.mts";

const metrics = { width, min: integer(1, 32000000, 2) };
export const frequency = onPages(
	"vocabulary",
	"Count words (width 1) or character groups (2 to 5) with at least min occurrences. Show rates and sample pages.",
	metrics,
	(pages, a) => vocabulary(pages, a.width, a.min, a.skip, a.take),
);
export const pairs = onPages(
	"cooccurrences",
	"Find terms sharing at least min pages with a phrase. Report Dice, lift and a joint example.",
	{ ...metrics, query, mode },
	(pages, a) =>
		associations(pages, a.query, a.mode, a.width, a.min, a.skip, a.take),
);
export const contrast = tool(
	"compare_books",
	"Compare two disjoint book groups. Rank terms by their smoothed log2 frequency ratio.",
	{ books, reference: books, ...metrics, ...windowFields },
	async (a, source, signal) => {
		const selected = new Set(a.books);
		const { pages, coverage } = await collect(
			source,
			[...a.books, ...a.reference],
			signal,
		);
		const left = pages.filter((p) => selected.has(p.book));
		const right = pages.filter((p) => !selected.has(p.book));
		return {
			coverage,
			...compare(left, right, a.width, a.min, a.skip, a.take),
		};
	},
	(a) => {
		const selected = new Set(a.books);
		if (a.reference.some((id) => selected.has(id))) throw new InputError();
	},
);
