import type { Page } from "./corpus.mts";
import { selected } from "./find-word.mts";
import { scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
import { cite } from "./pages.mts";

interface Filter {
	part?: string;
	subtype?: string;
	status?: "all" | "known" | "unknown";
}
export function lexical(w: Word) {
	return w.surface.length <= 120 && /[\p{L}\p{N}]/u.test(w.surface);
}
export function group(w: Word) {
	return JSON.stringify([w.part, w.subtype, w.lemma ?? w.surface]);
}
export function example(p: Page, w: Word) {
	const { part, subtype, unknown, start, end, surface } = w;
	return {
		term: w.lemma ?? surface,
		part,
		subtype,
		unknown,
		sample: { ...cite(p), start, end, surface },
	};
}
function entry(p: Page, w: Word) {
	return {
		...example(p, w),
		count: 0,
		inBooks: new Set<string>(),
		pages: 0,
		last: undefined as Page | undefined,
	};
}
export function wordForms(
	pages: Page[],
	filter: Filter,
	min: number,
	skip: number,
	take: number,
) {
	const forms = new Map<string, ReturnType<typeof entry>>();
	let tokens = 0;
	const analysis = scan(pages, (page, words) => {
		for (const w of words) {
			if (!lexical(w) || !selected(w, filter)) continue;
			if (filter.status === (w.unknown ? "known" : "unknown")) continue;
			const key = group(w);
			let row = forms.get(key);
			if (!row) {
				if (forms.size >= 250000) throw new Error("Select fewer books");
				row = entry(page, w);
				forms.set(key, row);
			}
			tokens++;
			row.count++;
			if (page !== row.last) row.pages++;
			row.inBooks.add(page.book);
			row.last = page;
		}
	});
	const rows = Array.from(forms.values())
		.filter((r) => r.count >= min)
		.sort((a, b) => b.count - a.count || b.pages - a.pages);
	const end = skip + take;
	return {
		analysis,
		tokens,
		distinct: forms.size,
		total: rows.length,
		next: end < rows.length ? end : null,
		terms: rows.slice(skip, end).map(({ last: _, inBooks, ...row }) => ({
			...row,
			books: inBooks.size,
			perMillion: Math.round((row.count * 100000000) / tokens) / 100,
		})),
	};
}
