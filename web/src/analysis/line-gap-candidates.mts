import { excerpt } from "./concordance.mts";
import { choice, integer } from "./fields.mts";
import { lineGaps } from "./line-gaps.mts";
import { onPages } from "./scope.mts";

export const lineGapCandidates = onPages(
	"line_gap_candidates",
	"Find short Japanese lines with spaces after punctuation. Check the scan for missing text or intentional breaks before dialogue. Use next as skip.",
	{
		source: choice(["current", "original"], "current"),
		minShortfall: integer(1, 77, 4),
	},
	(pages, { source, minShortfall, skip, take }) => {
		let total = 0;
		const items = [];
		for (const page of pages) {
			const original = source === "original" ? page.original : undefined;
			const reading =
				original === undefined ? page : { ...page, text: original };
			for (const hit of lineGaps(reading.text, minShortfall)) {
				if (total++ < skip || items.length >= take) continue;
				items.push({
					...excerpt(reading, hit.start, hit.end, 24),
					...hit,
					source: original === undefined ? "current" : "original",
				});
			}
		}
		return {
			source,
			minShortfall,
			items,
			total,
			next: skip + take < total ? skip + take : null,
		};
	},
);
