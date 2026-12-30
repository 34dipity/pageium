import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { display, scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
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
export function wordMatcher(target: Target) {
	const { field } = target;
	const key = (s: string) => {
		const n = s.normalize("NFKC").toLowerCase();
		return field === "reading"
			? n.replace(/[ぁ-ゖ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
			: n;
	};
	const q = key(target.query.trim());
	if (!q || /\s/u.test(q)) throw new InputError();
	return (w: Word) => {
		const value = w[field];
		return !!value && selected(w, target) && (value === q || key(value) === q);
	};
}
export function locateWords(
	pages: Page[],
	target: Target,
	skip: number,
	take: number,
) {
	const want = wordMatcher(target);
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
			if (!seen) found++;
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
		hits,
		next: skip + take < total ? skip + take : null,
	};
}
