import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { type EditRange, editRanges } from "./edit-ranges.mts";
import { cite } from "./pages.mts";

export interface Difference extends EditRange {
	page: Page;
	original: string;
}
export function* differences(pages: Page[]): Generator<Difference> {
	for (const page of pages) {
		const { original, text } = page;
		if (original === undefined || original === text) continue;
		for (const range of editRanges(original, text))
			yield { page, original, ...range };
	}
}

function context(page: Page, start: number, end: number) {
	const { before, match, after } = excerpt(page, start, end, 30);
	return { start, end, before, match, after };
}

export function example(edit: Difference) {
	const { page, original, originalStart, originalEnd, start, end, coarse } =
		edit;
	return {
		...cite(page),
		coarse,
		original: context({ ...page, text: original }, originalStart, originalEnd),
		current: context(page, start, end),
	};
}

export function revisionSpans(pages: Page[], skip: number, take: number) {
	let total = 0,
		coarse = 0,
		changed = 0;
	let previous: Page | undefined;
	const items = [];
	for (const edit of differences(pages)) {
		if (previous !== edit.page) {
			changed++;
			previous = edit.page;
		}
		if (edit.coarse) coarse++;
		if (total++ < skip || items.length >= take) continue;
		items.push(example(edit));
	}
	return {
		total,
		coarse,
		pages: changed,
		items,
		next: skip + take < total ? skip + take : null,
	};
}
