import type { Page } from "./corpus.mts";
import { cite, clusters } from "./pages.mts";

function firstChange(original: string, current: string) {
	const before = clusters.segment(original)[Symbol.iterator]();
	for (const { segment, index } of clusters.segment(current)) {
		if (before.next().value?.segment !== segment) return index;
	}
	return current.length;
}

function preview(text: string, start: number) {
	const end =
		clusters.segment(text).containing(start + 120)?.index ?? text.length;
	return text.slice(start, end);
}

export function revisions(pages: Page[], skip: number, take: number) {
	const items = [];
	let total = 0;
	for (const page of pages) {
		const { text, original } = page;
		if (original === undefined || original === text) continue;
		if (total++ < skip || items.length >= take) continue;
		const start = firstChange(original, text);
		const left = clusters.segment(text).containing(Math.max(0, start - 48));
		const from =
			left && left.index < start - 48
				? left.index + left.segment.length
				: Math.max(0, start - 48);
		items.push({
			...cite(page),
			start,
			before: text.slice(from, start),
			original: preview(original, start),
			current: preview(text, start),
			originalLength: original.length,
			currentLength: text.length,
		});
	}
	return { total, items, next: skip + take < total ? skip + take : null };
}
