import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import type { Border } from "./mark-borders.mts";

export class MarkCount {
	count = 0;
	pages = 0;
	books = new Set<string>();
	last?: Page;
	first?: { page: Page; at: Border };
	add(page: Page, at: Border) {
		this.first ??= { page, at };
		this.count++;
		if (this.last !== page) this.pages++;
		this.last = page;
		this.books.add(page.book);
	}
	result(marked: boolean) {
		const hit = this.first;
		const sample = hit
			? excerpt(
					hit.page,
					marked ? hit.at.start : hit.at.from,
					marked ? hit.at.end : hit.at.to,
				)
			: null;
		return {
			count: this.count,
			pages: this.pages,
			books: this.books.size,
			sample,
		};
	}
}
