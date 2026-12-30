import type { Page } from "./corpus.mts";
import { type Mode, matches, phrase } from "./matches.mts";
import { cite, clusters } from "./pages.mts";

export function excerpt(page: Page, start: number, end: number, width = 48) {
	const { text } = page;
	const parts = clusters.segment(text);
	const left = parts.containing(Math.max(0, start - width));
	const from =
		left && left.index < start - width
			? left.index + left.segment.length
			: Math.max(0, start - width);
	const to = parts.containing(end + width)?.index ?? text.length;
	return {
		...cite(page),
		start,
		end,
		before: text.slice(from, start),
		match: end - start > 512 ? null : text.slice(start, end),
		after: text.slice(end, to),
	};
}

interface Query {
	query: string;
	mode: Mode;
	near?: string;
	exclude?: string;
	distance?: number;
}

export function concordance(
	pages: Page[],
	{ query, mode, near, exclude, distance = 50 }: Query,
	skip: number,
	take: number,
) {
	const target = phrase(query, mode);
	const neighbor = near === undefined ? null : phrase(near, mode);
	const negative = exclude === undefined ? null : phrase(exclude, mode);
	const hits: ReturnType<typeof excerpt>[] = [];
	let total = 0,
		found = 0;
	for (const page of pages) {
		if (negative && !matches(page.text, negative).next().done) continue;
		const adjacent = neighbor ? matches(page.text, neighbor) : null;
		let other = adjacent?.next().value;
		let first = true;
		for (const { start, end } of matches(page.text, target)) {
			while (other && other.end + distance < start)
				other = adjacent?.next().value;
			if (neighbor && (!other || other.start > end + distance)) continue;
			if (first) found++;
			first = false;
			if (total >= skip && hits.length < take)
				hits.push(excerpt(page, start, end));
			total++;
		}
	}
	return {
		total,
		pages: found,
		hits,
		next: skip + take < total ? skip + take : null,
	};
}
