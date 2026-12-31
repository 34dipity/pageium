import type { Page } from "./corpus.mts";
import { scan } from "./lexicon.mts";
import { key, matches, NameCounts } from "./name-counts.mts";
import { names } from "./name-groups.mts";
import type { Name } from "./name-parts.mts";
import { type Options, results, spelling } from "./name-results.mts";
import { sentences } from "./sentences.mts";

interface PairSelection extends Options {
	anchor: string;
	anchorKind?: Name["kind"];
	anchorRole?: Name["role"];
	min: number;
}
export function paired(pages: Page[], a: PairSelection) {
	const target = {
		query: spelling(a.anchor, a.mode),
		kind: a.anchorKind,
		role: a.anchorRole,
	};
	const counts = new NameCounts();
	let found = 0;
	const analysis = scan(pages, (page, words, probe) => {
		for (const line of sentences(page.text, words)) {
			const all = Array.from(
				names(page.text, line, a.mode === "joined", probe),
			);
			const anchor = all.find((n) => matches(n, target));
			if (!anchor) continue;
			found++;
			const seen = new Set<string>();
			for (const n of all) {
				if (n.term === target.query) continue;
				const id = key(n);
				if (seen.has(id)) continue;
				seen.add(id);
				counts.add(page, n, anchor);
			}
		}
	});
	return { analysis, sentences: found, ...results(counts, a) };
}
