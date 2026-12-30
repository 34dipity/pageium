import type { Page } from "./corpus.mts";
import { type Mode, matches, phrase } from "./matches.mts";
import { cite } from "./pages.mts";
import { tokens } from "./terms.mts";

interface Pair {
	pages: number;
	together: number;
	sample?: ReturnType<typeof cite>;
}

export function associations(
	input: Page[],
	query: string,
	mode: Mode,
	width: number,
	min: number,
	skip: number,
	take: number,
) {
	const target = phrase(query, mode);
	const counts = new Map<string, Pair>();
	const self = new Set(tokens(query, width));
	let pages = 0,
		hits = 0;
	for (const page of input) {
		if (!page.text.trim()) continue;
		pages++;
		const hit = !matches(page.text, target).next().done;
		if (hit) hits++;
		const sample = cite(page);
		const seen = new Set<string>();
		for (const term of tokens(page.text, width)) {
			if (self.has(term) || seen.has(term)) continue;
			seen.add(term);
			const row: Pair = counts.get(term) ?? { pages: 0, together: 0 };
			row.pages++;
			if (hit) {
				row.together++;
				row.sample ??= sample;
			}
			counts.set(term, row);
			if (counts.size > 500000) throw new Error("Select fewer books");
		}
	}
	const rows = [];
	for (const [term, row] of counts) {
		const { sample, together } = row;
		if (!sample || together < min) continue;
		const lift = (together * pages) / (hits * row.pages);
		const dice = (2 * together) / (hits + row.pages);
		rows.push({ term, pages: row.pages, sample, together, lift, dice });
	}
	rows.sort((a, b) => b.dice - a.dice || b.together - a.together);
	const end = skip + take;
	return {
		pages,
		matches: hits,
		total: rows.length,
		next: end < rows.length ? end : null,
		terms: rows.slice(skip, end),
	};
}
