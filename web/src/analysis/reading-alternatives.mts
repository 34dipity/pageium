import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";
import { aroundReading, type Span } from "./reading-contexts.mts";

interface Count {
	count: number;
	pages: number;
	first: Page;
	last: Page;
	at: Span;
}
interface Context {
	left: string;
	right: string;
	observed: Count;
	forms: Map<string, Count>;
}

function occurrence(page: Page, at: Span): Count {
	return { count: 1, pages: 1, first: page, last: page, at };
}
function add(c: Count, page: Page) {
	c.count++;
	if (c.last !== page) c.pages++;
	c.last = page;
}
export function observed(pages: Page[], reading: string, width: number) {
	const pairs = new Map<string, Map<string, Context>>();
	let occurrences = 0,
		found = 0,
		contexts = 0;
	for (const p of pages) {
		let seen = false;
		for (const { left, right, at } of aroundReading(p.text, reading, width)) {
			occurrences++;
			if (!seen) found++;
			seen = true;
			const rights = pairs.get(left) ?? new Map<string, Context>();
			const context = rights.get(right);
			if (context) add(context.observed, p);
			else {
				if (++contexts > 50000) throw new AnalysisError("scope");
				rights.set(right, {
					left,
					right,
					observed: occurrence(p, at),
					forms: new Map(),
				});
				pairs.set(left, rights);
			}
		}
	}
	return { pairs, occurrences, contexts, pages: found };
}
