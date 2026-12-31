import { choice, integer, optional, query } from "./fields.mts";
import { kinds, roles } from "./name-parts.mts";
import { atStage } from "./problems.mts";
import { onPages } from "./scope.mts";

const fields = {
	kind: optional(choice(kinds)),
	role: optional(choice(roles)),
	mode: choice(["single", "joined"], "single"),
};
const ranked = {
	...fields,
	minInterpretations: integer(1, 9, 1),
	min: integer(1, 32000000, 1),
	query: optional(query),
};
const search = () => atStage("dictionary", () => import("./name-search.mts"));
export const nameCandidates = onPages(
	"name_candidates",
	"Rank Japanese name candidates by spelling, kind and role. Use joined mode for adjacent names or places with suffixes. Set minInterpretations to 2 for ambiguous spellings. Tags are estimates.",
	ranked,
	async (pages, a) => (await search()).candidates(pages, a),
);
export const nameMentions = onPages(
	"name_mentions",
	"Trace an exact name candidate to its printed spellings and offsets. Reuse the candidate mode. Try concordance for unclassified words.",
	{ ...fields, query },
	async (pages, a) => (await search()).mentions(pages, a),
);
export const namePairs = onPages(
	"name_pairs",
	"Count sentences with the anchor and another name. Filter companions with query, kind or role. Co-occurrence does not establish a relationship.",
	{
		...ranked,
		anchor: query,
		anchorKind: fields.kind,
		anchorRole: fields.role,
	},
	async (pages, a) =>
		(await atStage("dictionary", () => import("./name-pairs.mts"))).paired(
			pages,
			a,
		),
);
