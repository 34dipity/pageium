import type { Page } from "./corpus.mts";
import { type Target, wordMatcher } from "./find-word.mts";
import { scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
import { sentences } from "./sentences.mts";
import { example, group } from "./word-forms.mts";

function pair(p: Page, w: Word, anchor: Word) {
	const { start, end } = anchor;
	return {
		...example(p, w),
		anchor: { start, end },
		left: 0,
		right: 0,
		count: 0,
	};
}
export function nearby(
	pages: Page[],
	target: Target,
	distance: number,
	min: number,
	skip: number,
	take: number,
) {
	const want = wordMatcher(target);
	const pairs = new Map<string, ReturnType<typeof pair>>();
	let matches = 0;
	const analysis = scan(pages, (page, words) => {
		for (const sentence of sentences(page.text, words)) {
			for (const [i, anchor] of sentence.entries()) {
				if (!want(anchor)) continue;
				matches++;
				for (let j = Math.max(0, i - distance); j <= i + distance; j++) {
					const w = sentence[j];
					if (!w || i === j) continue;
					const key = group(w);
					let row = pairs.get(key);
					if (!row) {
						if (pairs.size >= 250000) throw new Error("Select fewer books");
						row = pair(page, w, anchor);
						pairs.set(key, row);
					}
					row.count++;
					if (j < i) row.left++;
					else row.right++;
				}
			}
		}
	});
	const rows = Array.from(pairs.values())
		.filter((r) => r.count >= min)
		.sort((a, b) => b.count - a.count);
	const end = skip + take;
	return {
		analysis,
		matches,
		total: rows.length,
		next: end < rows.length ? end : null,
		terms: rows.slice(skip, end),
	};
}
