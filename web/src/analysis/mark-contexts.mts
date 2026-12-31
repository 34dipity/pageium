import type { Page } from "./corpus.mts";
import {
	adjacentBorders,
	type Border,
	borders,
	type Selection,
} from "./mark-borders.mts";
import { MarkCount } from "./mark-count.mts";
import { AnalysisError } from "./problems.mts";

interface Row {
	left: string;
	right: string;
	marked: MarkCount;
	adjacent: MarkCount;
}
function key({ left, right }: Border) {
	return left + right;
}
export function markContexts(
	pages: Page[],
	a: Selection & { min: number; skip: number; take: number },
) {
	const rows = new Map<string, Row>();
	let found = 0,
		occurrences = 0;
	for (const p of pages) {
		let first = true;
		for (const b of borders(p.text, a)) {
			if (first) found++;
			first = false;
			occurrences++;
			const id = key(b);
			let r = rows.get(id);
			if (!r) {
				if (rows.size >= 50000) throw new AnalysisError("scope");
				r = {
					left: b.left,
					right: b.right,
					marked: new MarkCount(),
					adjacent: new MarkCount(),
				};
				rows.set(id, r);
			}
			r.marked.add(p, b);
		}
	}
	const sorted = [...rows.entries()]
		.filter(([, x]) => x.marked.count >= a.min)
		.sort(
			([, x], [, y]) =>
				y.marked.pages - x.marked.pages || y.marked.count - x.marked.count,
		);
	const end = a.skip + a.take;
	const window = new Map(sorted.slice(a.skip, end));
	if (window.size)
		for (const p of pages)
			for (const b of adjacentBorders(p.text, window))
				window.get(key(b))?.adjacent.add(p, b);
	const items = [...window.values()].map((x) => ({
		left: x.left,
		right: x.right,
		marked: x.marked.result(true),
		adjacent: x.adjacent.result(false),
	}));
	return {
		total: sorted.length,
		occurrences,
		pages: found,
		next: end < sorted.length ? end : null,
		items,
	};
}
