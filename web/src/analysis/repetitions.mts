import { fold } from "../page-text.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";

const sentences = new Intl.Segmenter("ja", { granularity: "sentence" });
type Span = [Page, number, number];
interface Group {
	count: number;
	pages: number;
	first: Span;
	other?: Span;
	last: Page;
}

function* lines(text: string) {
	for (const { 0: segment, index } of text.matchAll(/[^\r\n]+/gu))
		yield { segment, index };
}

export function repetitions(
	pages: Page[],
	unit: "sentence" | "line",
	length: number,
	min: number,
	skip: number,
	take: number,
) {
	const groups = new Map<string, Group>();
	for (const page of pages) {
		const parts =
			unit === "line" ? lines(page.text) : sentences.segment(page.text);
		for (const { segment, index } of parts) {
			const key = fold(segment);
			if (key.length < length || Array.from(key).length < length) continue;
			const start = index + segment.length - segment.trimStart().length;
			const where: Span = [page, start, index + segment.trimEnd().length];
			const row = groups.get(key);
			if (!row) {
				if (groups.size >= 500000) throw new Error("Select fewer books");
				groups.set(key, { first: where, last: page, count: 1, pages: 1 });
			} else {
				row.count++;
				if (row.last === page) continue;
				row.pages++;
				row.last = page;
				row.other ??= where;
			}
		}
	}
	const ranked = [...groups.values()]
		.filter((row) => row.pages >= min)
		.sort((a, b) => b.pages - a.pages || b.count - a.count);
	const end = skip + take;
	const items = ranked
		.slice(skip, end)
		.map(({ count, pages, first, other }) => ({
			count,
			pages,
			first: excerpt(...first),
			other: other ? excerpt(...other) : null,
		}));
	return {
		total: ranked.length,
		items,
		next: end < ranked.length ? end : null,
	};
}
