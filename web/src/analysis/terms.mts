import type { Page } from "./corpus.mts";
import { cite, clusters } from "./pages.mts";

const words = new Intl.Segmenter("ja", { granularity: "word" });

const needsClusters =
	/[^\p{ASCII}\u00a0-\u02ff\u2000-\u200b\u2010-\u205e\u2100-\u27ff\u3000-\u3029\u3030-\u3096\u309d-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff]/u;

export function* tokens(text: string, width: number) {
	const normalized = text.normalize("NFKC").toLowerCase();
	if (width === 1) {
		for (const { isWordLike, segment } of words.segment(normalized)) {
			if (isWordLike && segment.length <= 100) yield segment;
		}
		return;
	}
	if (!needsClusters.test(normalized)) {
		for (const { 0: run } of normalized.matchAll(/[\p{L}\p{N}]+/gu)) {
			for (let end = width; end <= run.length; end++)
				yield run.slice(end - width, end);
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
