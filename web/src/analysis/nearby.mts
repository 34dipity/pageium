import type { Page } from "./corpus.mts";
import { type Target, wordMatcher } from "./find-word.mts";
import { scan } from "./lexicon.mts";
import type { Word } from "./morphology.mts";
import { example, group, lexical } from "./word-forms.mts";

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
const stops =
	/[。｡.!?！？．\u2029]|(?:[\n\u2028]|\r(?!\n))\s*(?:[\n\u2028]|\r(?!\n))/u;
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
		const sentence: Word[] = [];
		function visit() {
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
			sentence.length = 0;
		}
		let last = 0;
		for (const word of words) {
			if (word.surface.length > 120) {
				visit();
				last = word.end;
				continue;
			}
			if (!lexical(word)) continue;
			if (stops.test(page.text.slice(last, word.start))) visit();
			sentence.push(word);
			last = word.end;
		}
		visit();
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
