import { location, windowFields } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { choice, integer, optional, query } from "./fields.mts";
import { AnalysisError, atStage } from "./problems.mts";
import { onPages } from "./scope.mts";
import { tool } from "./tool.mts";
import { passageKeys, singleWord, type Target } from "./word-query.mts";
export const morphology = tool(
	"morphology",
	"Inspect Japanese word forms, readings and parts of speech on a page. Start at a UTF-16 offset. Treat dictionary readings as estimates.",
	{
		...location,
		...windowFields,
		start: integer(0, 32000000, 0),
		source: choice(["current", "original"], "current"),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const page = pages.find((p) => p.page === a.page);
		if (!page) throw new AnalysisError("page");
		const { tagPage } = await atStage(
			"dictionary",
			() => import("./tag-page.mts"),
		);
		return tagPage(page, a.source, a.start, a.skip, a.take);
	},
);

const part = { part: optional(query), subtype: optional(query) };
const min = integer(1, 32000000, 1);
const target = {
	query,
	field: choice(["lemma", "reading", "surface"], "lemma"),
	...part,
};
function checkWord(a: Target) {
	singleWord(a.query, a.field);
}
export const lemmaSearch = onPages(
	"lemma_search",
	"Find a single word by dictionary form, surface or kana reading. Filter by Japanese part and subtype. Unknown words require surface.",
	target,
	async (pages, a) =>
		(await atStage("dictionary", () => import("./find-word.mts"))).locateWords(
			pages,
			a,
			a.skip,
			a.take,
		),
	checkWord,
);

const orderedTerms = {
	schema: {
		type: "array",
		items: query.schema,
		minItems: 2,
		maxItems: 6,
	},
	accepts: (v: unknown): v is string[] =>
		Array.isArray(v) &&
		v.length >= 2 &&
		v.length <= 6 &&
		v.every(query.accepts),
};
const terms = {
	schema: { ...orderedTerms.schema, uniqueItems: true },
	accepts: (v: unknown): v is string[] =>
		orderedTerms.accepts(v) && new Set(v).size === v.length,
};
export const findPassages = onPages(
	"find_passages",
	"Find two to six distinct words in one sentence in any order. Return the closest span per page and offsets in query order. Use surface for unknown words.",
	{ terms, field: target.field, span: integer(2, 64, 20) },
	async (pages, a) => {
		const { passages } = await atStage(
			"dictionary",
			() => import("./passages.mts"),
		);
		return passages(pages, a.terms, a.field, a.span, a.skip, a.take);
	},
	(a) => {
		passageKeys(a.terms, a.field, a.span);
	},
);
export const wordForms = onPages(
	"word_forms",
	"Count Japanese base forms by part and subtype. Filter by dictionary status. Unknown forms use printed spellings.",
	{ ...part, min, status: choice(["known", "unknown", "all"], "all") },
	async (pages, a) =>
		(await atStage("dictionary", () => import("./word-forms.mts"))).wordForms(
			pages,
			a,
			a.min,
			a.skip,
			a.take,
		),
);
export const nearbyTerms = onPages(
	"nearby_terms",
	"Count words to the left and right of a target within a word distance. Stop at sentence punctuation or a page break.",
	{ ...target, min, distance: integer(1, 12, 4) },
	async (pages, a) =>
		(await atStage("dictionary", () => import("./nearby.mts"))).nearby(
			pages,
			a,
			a.distance,
			a.min,
			a.skip,
			a.take,
		),
	checkWord,
);

export const sequences = onPages(
	"word_sequences",
	"Rank sequences of two to six consecutive words including a query. Keep particles and repetitions. Count each window once within its sentence. Use surface for unknown words.",
	{ query, field: target.field, width: integer(2, 6, 3), min },
	async (pages, a) =>
		(
			await atStage("dictionary", () => import("./word-sequences.mts"))
		).wordSequences(pages, a),
	checkWord,
);
export const followSequence = onPages(
	"sequence_hits",
	"Follow terms from word_sequences in order. Match overlapping occurrences, including repetitions. Use the same field and selection.",
	{ terms: orderedTerms, field: target.field },
	async (pages, a) =>
		(
			await atStage("dictionary", () => import("./sequence-hits.mts"))
		).sequenceHits(pages, a.terms, a.field, a.skip, a.take),
	(a) => {
		for (const term of a.terms) singleWord(term, a.field);
	},
);
