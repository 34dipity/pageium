import { type EmbeddedPages, pageKey } from "../embedded-pages.mts";
import { fold } from "../page-text.mts";
import {
	type EmbeddedPage,
	splitPassages,
	validVectors,
} from "../related-pages.mts";
import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";

export function checkVectors(vectors: Float32Array, count: number) {
	if (!validVectors(vectors, count)) throw new Error("Invalid passage vectors");
}

export interface Indexed extends EmbeddedPage {
	page: Page;
}
export function lookup(pages: Page[], store: Pick<EmbeddedPages, "get">) {
	const indexed: Indexed[] = [];
	let count = 0,
		blank = 0,
		unindexed = 0;
	for (const page of pages) {
		const pieces = splitPassages(page.text);
		if (!pieces.length) {
			blank++;
			continue;
		}
		const vectors = store.get(pageKey(page.text), "reject");
		if (!vectors) {
			unindexed++;
			continue;
		}
		count += pieces.length;
		if (count > 100000) throw new AnalysisError("scope");
		checkVectors(vectors, pieces.length);
		const passages = pieces.map((text) => ({ text, folded: fold(text) }));
		indexed.push({ page, folded: fold(page.text), passages, vectors });
	}
	return {
		indexed,
		coverage: { indexed: indexed.length, blank, unindexed, passages: count },
	};
}
