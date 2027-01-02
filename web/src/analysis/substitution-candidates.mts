import { excerpt } from "./concordance.mts";
import { choice, integer, optional } from "./fields.mts";
import { agreement } from "./revision-agreement.mts";
import { example } from "./revision-spans.mts";
import { onPages } from "./scope.mts";
import { imported, replacement } from "./substitution-forms.mts";
import { rankSubstitutions } from "./substitution-ranking.mts";

export const substitutionCandidates = onPages(
	"substitution_candidates",
	"Find recurring replacements for short readings between different Japanese letters. Check how often each neighboring pair occurs on other pages. Compare the target with an earlier edit and a use of the proposed phrase. Verify the scans before deciding.",
	{
		imported: optional(imported),
		replacement: optional(replacement),
		minPages: integer(1, 100000, 2),
		maxPairPages: integer(0, 100000, 2),
		target: choice(["current", "original", "unreviewed"], "current"),
		evidence: choice(["selection", "same_book"], "selection"),
	},
	(pages, a) => {
		const { rows, ...summary } = rankSubstitutions(pages, a);
		const source = a.target === "original" ? "original" : "current";
		const matched = source === "original" ? agreement(rows) : null;
		const end = a.skip + a.take;
		const items = rows.slice(a.skip, end).map((row) => {
			const { page, text, start, end: stop, sample, phrase, ...info } = row;
			const width = info.left.length + info.output.length + info.right.length;
			return {
				...info,
				target: { ...excerpt({ ...page, text }, start, stop, 30), source },
				sample: example(sample),
				phrase: excerpt(phrase.page, phrase.start, phrase.start + width, 30),
				sameEdit: matched?.has(row) ?? null,
			};
		});
		return {
			target: a.target,
			evidence: a.evidence,
			minPages: a.minPages,
			maxPairPages: a.maxPairPages,
			...(a.imported === undefined ? {} : { imported: a.imported }),
			...(a.replacement === undefined ? {} : { replacement: a.replacement }),
			...summary,
			pages: new Set(rows.map((r) => r.page)).size,
			total: rows.length,
			sameEdit: matched?.size ?? null,
			items,
			next: end < rows.length ? end : null,
		};
	},
);
