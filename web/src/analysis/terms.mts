import type { Page } from "./corpus.mts";
import { cite, clusters } from "./pages.mts";

const words = new Intl.Segmenter("ja", { granularity: "word" });

export function* tokens(text: string, width: number) {
	const normalized = text.normalize("NFKC").toLowerCase();
	if (width === 1) {
		for (const { isWordLike, segment } of words.segment(normalized)) {
			if (isWordLike && segment.length <= 100) yield segment;
		}
		return;
	}
	const group: string[] = [];
	for (const { segment } of clusters.segment(normalized)) {
		if (!/[\p{L}\p{N}]/u.test(segment) || segment.length > 16) group.length = 0;
		else {
			group.push(segment);
			if (group.length === width) {
				yield group.join("");
				group.shift();
			}
		}
	}
}

interface Frequency {
	count: number;
	books: number;
	pages: number;
	sample: ReturnType<typeof cite>;
}

export function frequencies(pages: Page[], width: number) {
	const terms = new Map<string, Frequency>();
	let total = 0;
	const books = new Map<string, Set<string>>();
	for (const page of pages) {
		const seen = new Set<string>();
		const book = books.get(page.book) ?? new Set<string>();
		books.set(page.book, book);
		const sample = cite(page);
		for (const term of tokens(page.text, width)) {
			let row = terms.get(term);
			if (!row) {
				if (terms.size >= 500000) throw new Error("Select fewer books");
				row = { count: 0, books: 0, pages: 0, sample };
				terms.set(term, row);
			}
			total++;
			row.count++;
			if (!book.has(term)) row.books++;
			book.add(term);
			if (!seen.has(term)) row.pages++;
			seen.add(term);
		}
	}
	return { tokens: total, terms };
}
