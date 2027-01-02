import type { Page } from "./corpus.mts";
import { indexPhrases, literalHits } from "./revision-matches.mts";

interface Location {
	page: Page;
	start: number;
}
interface Support {
	pages: number;
	first?: Location;
	second?: Location;
	last?: Page;
}

export function phraseEvidence(pages: Page[], terms: ReadonlySet<string>) {
	const counts = new Map<string, Support>();
	for (const term of terms) counts.set(term, { pages: 0 });
	const index = indexPhrases(counts);
	for (const page of pages) {
		for (const { at, value } of literalHits(page.text, index)) {
			if (value.last === page) continue;
			value.last = page;
			value.pages++;
			if (!value.first) value.first = { page, start: at };
			else value.second ??= { page, start: at };
		}
	}
	return (target: Page) => {
		const onTarget = new Set<Support>();
		for (const { value } of literalHits(target.text, index))
			onTarget.add(value);
		return (term: string) => {
			const value = counts.get(term);
			if (!value) return { pages: 0, sample: undefined };
			const pages = value.pages - Number(onTarget.has(value));
			const sample = value.first?.page === target ? value.second : value.first;
			return { pages, sample };
		};
	};
}
