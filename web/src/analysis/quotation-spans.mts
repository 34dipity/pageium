import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { quotations } from "./quotations.mts";

interface Options {
	source: "original" | "current";
	kind: "all" | "paired" | "open" | "close" | "mismatch" | "crossing";
	minPages?: number;
	skip: number;
	take: number;
}

export function quotationSpans(
	pages: Page[],
	{ source, kind, minPages = 1, skip, take }: Options,
) {
	const selected =
		source === "current"
			? pages
			: pages.map((p) =>
					p.original === undefined ? p : { ...p, text: p.original },
				);
	const counts = { paired: 0, open: 0, close: 0, mismatch: 0, crossing: 0 };
	const items = [];
	let total = 0;
	function endpoint(pos?: { page: Page; start: number }) {
		if (!pos) return null;
		const { page, start } = pos;
		return {
			...excerpt(page, start, start + 1, 24),
			source: page.original === undefined ? "current" : source,
		};
	}
	for (const q of quotations(selected)) {
		counts[q.kind]++;
		const { opening, closing } = q;
		const span =
			opening && closing ? 1 + closing.page.page - opening.page.page : 1;
		const crossing = span > 1 && q.kind === "paired";
		if (crossing) counts.crossing++;
		if (span < minPages) continue;
		if (kind !== "all" && kind !== q.kind && !(kind === "crossing" && crossing))
			continue;
		if (total++ < skip || items.length >= take) continue;
		items.push({
			kind: q.kind,
			pages: span,
			depth: q.depth,
			boundary: q.boundary,
			expected: opening?.expected,
			opening: endpoint(opening),
			closing: endpoint(closing),
		});
	}
	return {
		source,
		counts,
		total,
		next: skip + take < total ? skip + take : null,
		items,
	};
}
