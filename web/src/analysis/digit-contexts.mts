import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";

import { matchesLayout, type ReadingLayout } from "./reading-layout.mts";

interface Group {
	count: number;
	pages: number;
	last: Page;
	sample: { page: Page; start: number; end: number };
}
const between =
	/(?<=([ぁ-ゖ][\u3099\u309a]?)(\r\n|[\r\n\u2028])?)[0-9０-９]{1,4}(?=(\r\n|[\r\n\u2028])?([ぁ-ゖ][\u3099\u309a]?))/gu;

export function digitContexts(
	pages: Page[],
	digits: string | undefined,
	skip: number,
	take: number,
	layout: ReadingLayout = "inline",
) {
	const rows = new Map<string, Group>();
	let occurrences = 0,
		matched = 0;
	for (const page of pages) {
		let found = false;
		for (const hit of page.text.matchAll(between)) {
			if (!matchesLayout(layout, !!hit[2], !!hit[3])) continue;
			const token = hit[0].normalize("NFKC");
			if (digits !== undefined && digits !== token) continue;
			occurrences++;
			if (!found) matched++;
			found = true;
			const pattern = `${hit[1]}${token}${hit[4]}`.normalize("NFC");
			const row = rows.get(pattern);
			if (row) {
				row.count++;
				if (row.last !== page) row.pages++;
				row.last = page;
			} else {
				if (rows.size >= 50000) throw new AnalysisError("scope");
				const start = hit.index;
				rows.set(pattern, {
					count: 1,
					pages: 1,
					last: page,
					sample: { page, start, end: start + hit[0].length },
				});
			}
		}
	}
	const ordered = [...rows].sort(
		([, a], [, b]) => b.pages - a.pages || b.count - a.count,
	);
	const items = ordered
		.slice(skip, skip + take)
		.map(([pattern, { sample, pages, count }]) => ({
			pattern,
			pages,
			count,
			sample: excerpt(sample.page, sample.start, sample.end),
		}));
	return {
		total: rows.size,
		pages: matched,
		occurrences,
		items,
		next: skip + take < rows.size ? skip + take : null,
	};
}
