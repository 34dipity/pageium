import type { Page } from "./corpus.mts";
import { query } from "./fields.mts";
import { scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
import { sentences } from "./sentences.mts";
import { singleWord, type Target, wordKey } from "./word-query.mts";

export function sequenceWindows(
	pages: Page[],
	field: Target["field"],
	term: string,
	width: number,
	visit: (page: Page, terms: string[], words: Word[]) => void,
) {
	const target = singleWord(term, field);
	return scan(pages, (page, words) => {
		for (const line of sentences(page.text, words)) {
			if (line.length < width) continue;
			const keys: string[] = [];
			let first = 0,
				last = -1;
			for (const [i, w] of line.entries()) {
				const key = wordKey(w[field] ?? "", field);
				keys.push(key);
				if (
					!key ||
					(key.length > 120 && !query.accepts(key)) ||
					/\s/u.test(key)
				)
					first = i + 1;
				if (key === target) last = i;
				const start = i - width + 1;
				if (start >= first && start <= last)
					visit(page, keys.slice(start), line.slice(start, i + 1));
			}
		}
	});
}
