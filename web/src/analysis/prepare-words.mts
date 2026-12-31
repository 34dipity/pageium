import type { Page } from "./corpus.mts";
import { checkSize } from "./lexicon.mts";
import { analyze, withDictionary } from "./morphology.mts";
import { readingKey } from "./word-identity.mts";
import { packWords } from "./word-spans.mts";
import { WordTags } from "./word-tags.mts";

export function prepareWords(pages: Page[]) {
	for (const page of pages) checkSize(page.text);
	const table = new WordTags(),
		rows = new Map<string, Buffer>();
	let tokens = 0;
	withDictionary((t) => {
		for (const { text } of pages) {
			if (!text.trim()) continue;
			const key = readingKey(text);
			if (rows.has(key)) continue;
			const words = analyze(t, text);
			tokens += words.length;
			rows.set(key, packWords(table, words));
		}
	});
	return { rows, tags: table.bytes(), tokens };
}
export type PreparedWords = ReturnType<typeof prepareWords>;
