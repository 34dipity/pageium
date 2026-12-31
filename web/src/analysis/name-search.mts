import type { Page } from "./corpus.mts";
import { scan } from "./lexicon.mts";
import { matches, NameCounts } from "./name-counts.mts";
import { names } from "./name-groups.mts";
import type { Name } from "./name-parts.mts";
import { type Options, results, sample, spelling } from "./name-results.mts";

export function candidates(pages: Page[], a: Options & { min: number }) {
	const counts = new NameCounts();
	const analysis = scan(pages, (page, words, probe) => {
		for (const n of names(page.text, words, a.mode === "joined", probe))
			counts.add(page, n);
	});
	return { analysis, ...results(counts, a) };
}
function hit(page: Page, n: Name) {
	return { ...sample(page, n), term: n.term, kind: n.kind, role: n.role };
}
export function mentions(pages: Page[], a: Options & { query: string }) {
	const filter = { ...a, query: spelling(a.query, a.mode) };
	const items: ReturnType<typeof hit>[] = [];
	let total = 0,
		found = 0;
	const analysis = scan(pages, (page, words, probe) => {
		let first = true;
		for (const n of names(page.text, words, a.mode === "joined", probe)) {
			if (!matches(n, filter)) continue;
			if (first) found++;
			first = false;
			if (total++ >= a.skip && items.length < a.take) items.push(hit(page, n));
		}
	});
	const end = a.skip + a.take;
	return {
		analysis,
		total,
		pages: found,
		items,
		next: end < total ? end : null,
	};
}
