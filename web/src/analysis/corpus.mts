import assert from "node:assert/strict";
import { bookLimit } from "./fields.mts";
import type { Library } from "./library.mts";

import { AnalysisError } from "./problems.mts";
export interface Page {
	book: string;
	page: number;
	url: string;
	record?: string;
	text: string;
	original?: string;
}

export type Corpus = Awaited<ReturnType<typeof collect>>;

export function checkSelection(books: number, pages: number, units: number) {
	if (books > bookLimit || pages > 100_000 || units > 32_000_000)
		throw new AnalysisError("scope");
}

export async function collect(
	library: Pick<Library, "books" | "text" | "base">,
	ids: readonly string[] | undefined,
	signal: AbortSignal,
) {
	const catalog = await library.books(signal);
	const found = new Map(catalog.map((item) => [item.id, item]));
	const scope = ids ?? Array.from(found.keys());
	checkSelection(scope.length, 0, 0);
	assert(new Set(scope).size === scope.length);
	const books = scope.map((id) => {
		const title = found.get(id);
		if (!title) throw new AnalysisError("missing");
		return title;
	});
	const pages: Page[] = [];
	const missing: string[] = [];
	let empty = 0,
		reviewed = 0,
		size = 0;
	for (const { id } of books) {
		signal.throwIfAborted();
		const data = await library.text(id, signal);
		if (!data) {
			missing.push(id);
			continue;
		}
		for (const [i, text] of data.pages.entries()) {
			const page = i + 1;
			const url = `${library.base}#book=${id}&folder=&page=${page}`;
			const citation = data.citations?.[i],
				original = data.originals?.[page];
			size += text.length + (original?.length ?? 0);
			checkSelection(scope.length, pages.length + 1, size);
			if (!text.trim()) empty++;
			if (original !== undefined) reviewed++;
			const record = citation ? `${library.base}pages/${citation}` : undefined;
			pages.push({ book: id, page, url, record, text, original });
		}
	}
	return {
		books,
		pages,
		coverage: {
			books: books.length,
			missing,
			pages: pages.length,
			empty,
			reviewed,
		},
	};
}
