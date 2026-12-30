import type { Word } from "./morphology.mts";
import { lexical } from "./word-forms.mts";

const stops =
	/[。｡.!?！？．\u2029]|(?:[\n\u2028]|\r(?!\n))\s*(?:[\n\u2028]|\r(?!\n))/u;
export function* sentences(text: string, words: Word[]) {
	let last = 0,
		sentence: Word[] = [];
	for (const word of words) {
		const long = word.surface.length > 120;
		if (!long && !lexical(word)) continue;
		if (long || stops.test(text.slice(last, word.start))) {
			if (sentence.length) yield sentence;
			sentence = [];
		}
		if (!long) sentence.push(word);
		last = word.end;
	}
	if (sentence.length) yield sentence;
}
