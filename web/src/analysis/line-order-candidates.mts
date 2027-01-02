import { excerpt } from "./concordance.mts";
import { choice, integer } from "./fields.mts";
import { compareLines } from "./line-evidence.mts";
import { strongest } from "./line-order.mts";
import { type Counts, countLines } from "./line-pairs.mts";
import { onPages } from "./scope.mts";

export const lineOrderCandidates = onPages(
	"line_order_candidates",
	"Find pages that may alternate between two columns. Compare consecutive lines with lines two positions apart using evidence from other selected pages. Check the scan before changing the text. Use next as skip.",
	{
		minLength: integer(2, 120, 10),
		minScore: integer(0, 256, 20),
		source: choice(["current", "original"], "current"),
	},
	(pages, { minLength, minScore, source, skip, take }) => {
		const all: Counts = new Map();
		const readings = pages.map((page) =>
			source === "original" && page.original !== undefined
				? { ...page, text: page.original }
				: page,
		);
		for (const page of readings) countLines(page.text, all);
		const rows = [];
		for (const page of readings) {
			const local: Counts = new Map();
			const lines = countLines(page.text, local);
			if (lines.length < 12) continue;
			const hit = strongest(lines, compareLines(lines, all, local, minLength));
			if (hit && hit.score >= minScore) rows.push({ page, hit });
		}
		rows.sort((a, b) => b.hit.score - a.hit.score);
		const items = rows.slice(skip, skip + take).map(({ page, hit }) => ({
			...excerpt(page, hit.start, hit.end, 24),
			...hit,
			source: page.original === undefined ? "current" : source,
		}));
		return {
			minLength,
			minScore,
			source,
			total: rows.length,
			items,
			next: skip + take < rows.length ? skip + take : null,
		};
	},
);
