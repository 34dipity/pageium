import { type EmbeddedPages, pageKey } from "../embedded-pages.mts";
import { dimensions, splitPassages, validVectors } from "../related-pages.mts";
import type { Page } from "./corpus.mts";
import { checkVectors } from "./vectors.mts";

export async function prepare(
	pages: Page[],
	target: Pick<EmbeddedPages, "add">,
	previous: Pick<EmbeddedPages, "get"> | undefined,
	embed: (text: string) => Promise<Float32Array>,
) {
	let embedded = 0,
		reused = 0,
		passages = 0;
	const seen = new Set<string>();
	for (const page of pages) {
		const key = pageKey(page.text);
		if (seen.has(key)) continue;
		seen.add(key);
		const parts = splitPassages(page.text);
		if (!parts.length) continue;
		passages += parts.length;
		const saved = previous?.get(key);
		if (saved && validVectors(saved, parts.length)) {
			target.add(key, saved);
			reused++;
			continue;
		}
		const row = new Float32Array(parts.length * dimensions);
		for (const [i, p] of parts.entries()) {
			const v = await embed(p);
			checkVectors(v, 1);
			row.set(v, i * dimensions);
		}
		target.add(key, row);
		embedded++;
	}
	return { embedded, reused, passages };
}
