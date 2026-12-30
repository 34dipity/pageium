import { between } from "./between.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { integer, query } from "./fields.mts";
import { onPages } from "./scope.mts";

interface Entry {
	count: number;
	pages: number;
	last?: Page;
	sample: Page;
	start: number;
	end: number;
}
export function contextVariants(
	pages: Page[],
	left: string,
	right: string,
	max: number,
	skip: number,
	take: number,
) {
	const entries = new Map<string, Entry>();
	let matches = 0,
		found = 0;
	for (const page of pages) {
		let seen = false;
		for (const { form, start, end } of between(page.text, left, right, max)) {
			if (!seen) found++;
			seen = true;
			matches++;
			let entry = entries.get(form);
			if (!entry) {
				if (entries.size >= 250000) throw new Error("Select fewer books");
				entry = { count: 0, pages: 0, sample: page, start, end };
				entries.set(form, entry);
			}
			entry.count++;
			if (page !== entry.last) entry.pages++;
			entry.last = page;
		}
	}
	const ranks = Array.from(entries).sort(
		([, a], [, b]) => b.pages - a.pages || b.count - a.count,
	);
	const end = skip + take;
	return {
		matches,
		pages: found,
		total: ranks.length,
		next: end < ranks.length ? end : null,
		forms: ranks.slice(skip, end).map(([form, r]) => ({
			form: form.length <= 120 ? form : null,
			count: r.count,
			pages: r.pages,
			sample: excerpt(r.sample, r.start, r.end),
		})),
	};
}
export const contexts = onPages(
	"context_variants",
	"Compare short gaps between left and right phrases after normalization. Empty forms can mean adjacent phrases or spacing. Verify readings on the scan.",
	{ left: query, right: query, gap: integer(0, 12, 3) },
	(pages, a) => contextVariants(pages, a.left, a.right, a.gap, a.skip, a.take),
);
