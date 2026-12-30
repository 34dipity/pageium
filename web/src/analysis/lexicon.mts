import pkg from "lindera-wasm-ipadic-nodejs/package.json" with { type: "json" };
import type { Page } from "./corpus.mts";
import { analyze, type Word, withDictionary } from "./morphology.mts";
import { InputError } from "./tool.mts";
export const dictionary = {
	analyzer: "Lindera",
	version: pkg.version,
	dictionary: "IPADIC",
	mode: "normal",
};
export const checkSize = (text: string) => {
	if (Buffer.byteLength(text) > 65536)
		throw new InputError("Use shorter pages");
};
export function scan(
	pages: Page[],
	visit: (page: Page, words: Word[]) => void,
) {
	let tokens = 0,
		unknown = 0,
		oversized = 0;
	for (const p of pages) checkSize(p.text);
	withDictionary((t) => {
		for (const p of pages) {
			const words = analyze(t, p.text);
			tokens += words.length;
			for (const w of words) {
				if (w.unknown) unknown++;
				if (w.surface.length > 120) oversized++;
			}
			visit(p, words);
		}
	});
	return { ...dictionary, tokens, unknown, oversized };
}
export function display(w: Word) {
	return { ...w, surface: w.surface.length > 120 ? null : w.surface };
}
