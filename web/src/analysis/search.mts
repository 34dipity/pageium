import { location } from "./catalog.mts";
import { concordance } from "./concordance.mts";
import { choice, integer, optional, query } from "./fields.mts";
import { queryTerms, rank } from "./ranking.mts";
import { onPages } from "./scope.mts";
import { similar } from "./similar.mts";
import { spellings } from "./spellings.mts";
import { InputError } from "./tool.mts";

export { InputError };
export const mode = choice(
	["verbatim", "normalized", "variants"],
	"normalized",
);
export const width = integer(1, 5, 1);
export const find = onPages(
	"concordance",
	"Find non-overlapping matches. Set near and a UTF-16 gap or exclude pages with a phrase.",
	{
		query,
		mode,
		near: optional(query),
		exclude: optional(query),
		distance: optional(integer(0, 10000)),
	},
	(pages, args) => concordance(pages, args, args.skip, args.take),
	(args) => {
		if (args.distance !== undefined && !args.near) throw new InputError();
	},
);
export const forms = onPages(
	"spellings",
	"Count observed variants and separately sample possible recognition errors for review.",
	{ query },
	(pages, a) => spellings(pages, a.query, a.skip, a.take),
);
export const rankPages = onPages(
	"rank_pages",
	"Rank pages by BM25. Use width 1 for words or 2 to 5 for character groups.",
	{ query, width },
	(pages, a) => rank(pages, a.query, a.width, a.skip, a.take),
	(a) => {
		queryTerms(a.query, a.width);
	},
);
export const similarPages = onPages(
	"similar_pages",
	"Find pages sharing at least min terms with a page in scope. Rank by Jaccard similarity.",
	{ ...location, width: integer(1, 5, 3), min: integer(1, 100000, 3) },
	(pages, a) => similar(pages, a, a.width, a.min, a.skip, a.take),
);

export const semanticSearch = onPages(
	"semantic_search",
	"Rank visible pages by meaning and shared words. Set contains to require a normalized phrase within each passage. Use nearest for suggestions without a relevance threshold. Check coverage and verify cited passages.",
	{
		query,
		contains: optional(query),
		ranking: choice(["hybrid", "nearest"], "hybrid"),
	},
	async (pages, a, source) => {
		const { infer } = await import("./inference.mts");
		return infer(
			pages,
			a.query,
			a.skip,
			a.take,
			{
				index: process.env.PAGEIUM_ANALYSIS_INDEX,
				ranking: a.ranking,
				contains: a.contains,
				model: process.env.PAGEIUM_ANALYSIS_MODEL,
			},
			source.question,
		);
	},
);
