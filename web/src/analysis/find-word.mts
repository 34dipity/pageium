import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { display, scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
import { cite } from "./pages.mts";
import { InputError } from "./tool.mts";
export interface Target {
	query: string;
	field: "lemma" | "surface" | "reading";
	part?: string;
	subtype?: string;
}
export function selected(w: Word, filter: { part?: string; subtype?: string }) {
	return (
		(!filter.part || filter.part === w.part) &&
		(!filter.subtype || filter.subtype === w.subtype)
	);
}
export function wordKey(s: string, field: Target["field"]) {
	const n = s.normalize("NFKC").toLowerCase();
	return field === "reading"
		? n.replace(/[ぁ-ゖ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
		: n;
}
export function wordMatcher(target: Target) {
	const { field } = target;
	const q = wordKey(target.query.trim(), field);
	if (!q || /\s/u.test(q)) throw new InputError();
	return (w: Word) => {
		const value = w[field];
		return (
			!!value &&
			selected(w, target) &&
			(value === q || wordKey(value, field) === q)
		);
	};
}
export function locateWords(
	pages: Page[],
	target: Target,
	skip: number,
	take: number,
) {
	const want = wordMatcher(target);
	const books = new Set<string>();
	const forms = new Map<
		string,
		{
			count: number;
			sample: ReturnType<typeof cite> & { start: number; end: number };
		}
	>();
	let total = 0,
		found = 0;
	const hits: {
		context: ReturnType<typeof excerpt>;
		word: ReturnType<typeof display>;
	}[] = [];
	const analysis = scan(pages, (page, words) => {
		let seen = false;
		for (const word of words) {
			if (!want(word)) continue;
			if (!seen) {
				found++;
				books.add(page.book);
			}
			const { surface, start, end } = word;
			const previous = forms.get(surface);
			if (previous) previous.count++;
			else {
				if (forms.size >= 100000) throw new Error("Select fewer books");
				forms.set(surface, { count: 1, sample: { ...cite(page), start, end } });
			}
			seen = true;
			if (total++ >= skip && hits.length < take)
				hits.push({
					context: excerpt(page, word.start, word.end),
					word: display(word),
				});
		}
	});
	return {
		analysis,
		total,
		pages: found,
		books: books.size,
		distinct: forms.size,
		surfaces: Array.from(forms)
			.sort(([, a], [, b]) => b.count - a.count)
			.slice(0, 10)
			.map(([surface, row]) => ({
				...row,
				surface: surface.length > 120 ? null : surface,
			})),
		hits,
		next: skip + take < total ? skip + take : null,
	};
}
