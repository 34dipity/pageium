import type { Page } from "./corpus.mts";
import { analyze, type Word, withDictionary } from "./morphology.mts";
import { openWords } from "./open-words.mts";
import { AnalysisError } from "./problems.mts";
import { dictionary } from "./word-identity.mts";

export const checkSize = (text: string) => {
	if (Buffer.byteLength(text) > 65536) throw new AnalysisError("longPage");
};
export function scan(
	pages: Page[],
	visit: (page: Page, words: Word[], probe: (text: string) => Word[]) => void,
) {
	let tokens = 0,
		unknown = 0,
		oversized = 0;
	for (const p of pages) checkSize(p.text);
	let reused = 0;
	const saved = pages.length
		? openWords(process.env.PAGEIUM_ANALYSIS_WORDS)
		: undefined;
	try {
		withDictionary((t) => {
			for (const p of pages) {
				const hit = saved?.get(p.text);
				if (hit) reused++;
				const words = hit ?? analyze(t, p.text);
				tokens += words.length;
				for (const w of words) {
					if (w.unknown) unknown++;
					if (w.surface.length > 120) oversized++;
				}
				visit(p, words, (text) => analyze(t, text));
			}
		});
	} finally {
		saved?.close();
	}
	return {
		...dictionary,
		tokens,
		unknown,
		oversized,
		reused,
		analyzed: pages.length - reused,
	};
}
export function display(w: Word) {
	return { ...w, surface: w.surface.length > 120 ? null : w.surface };
}
