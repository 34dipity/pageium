import type { Page } from "./corpus.mts";
import { checkSize } from "./lexicon.mts";
import { analyze, withDictionary } from "./morphology.mts";
import { openWords } from "./open-words.mts";
import { readingKey } from "./word-identity.mts";
import { packWords } from "./word-spans.mts";
import { WordTags } from "./word-tags.mts";

export function prepareWords(pages: Page[], previous?: string) {
	for (const page of pages) checkSize(page.text);
	const table = new WordTags(),
		rows = new Map<string, Buffer>();
	let tokens = 0,
		reused = 0;
	const prior = pages.length ? openWords(previous) : undefined;
	try {
		withDictionary((t) => {
			for (const { text } of pages) {
				if (!text.trim()) continue;
				const key = readingKey(text);
				if (rows.has(key)) continue;
				const hit = prior?.get(text);
				if (hit) reused++;
				const words = hit ?? analyze(t, text);
				tokens += words.length;
				rows.set(key, packWords(table, words));
			}
		});
	} finally {
		prior?.close();
	}
	return { rows, tags: table.bytes(), tokens, reused };
}
export type PreparedWords = ReturnType<typeof prepareWords>;
