import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { borders, type Selection } from "./mark-borders.mts";

export function markHits(
	pages: Page[],
	a: Selection & { skip: number; take: number },
) {
	const items = [];
	let total = 0,
		found = 0;
	for (const p of pages) {
		let first = true;
		for (const b of borders(p.text, a)) {
			if (first) found++;
			first = false;
			if (total++ >= a.skip && items.length < a.take)
				items.push({ ...b, ...excerpt(p, b.start, b.end) });
		}
	}
	return {
		total,
		pages: found,
		next: a.skip + a.take < total ? a.skip + a.take : null,
		items,
	};
}
