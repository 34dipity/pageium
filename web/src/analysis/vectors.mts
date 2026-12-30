import type { EmbeddedPages } from "../embedded-pages.mts";
import { pageKey } from "../embedded-pages.mts";
import { fold } from "../page-text.mts";
import {
	dimensions,
	type EmbeddedPage,
	similarity,
	splitPassages,
} from "../related-pages.mts";
import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";

export function checkVectors(vectors: Float32Array, count: number) {
	if (vectors.length !== count * dimensions)
		throw new Error("Unexpected vector count");
	for (let i = 0; i < vectors.length; i += dimensions) {
		const v = vectors.subarray(i, i + dimensions);
		if (!(Math.abs(similarity(v, v) - 1) < 0.001))
			throw new Error("Invalid unit vector");
	}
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
		const vectors = store.get(pageKey(page.text));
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
