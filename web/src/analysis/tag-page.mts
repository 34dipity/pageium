import type { Page } from "./corpus.mts";
import { display, scan } from "./lexicon.mts";
import { cite } from "./pages.mts";
import { InputError } from "./tool.mts";
export function tagPage(
	page: Page,
	source: "original" | "current",
	start: number,
	skip: number,
	take: number,
) {
	const text = source === "original" ? page.original : page.text;
	if (text === undefined || start > text.length) throw new InputError();
	const items: ReturnType<typeof display>[] = [];
	let total = 0;
	const analysis = scan([{ ...page, text }], (_, words) => {
		for (const word of words) {
			if (word.end <= start) continue;
			if (total++ >= skip && items.length < take) items.push(display(word));
		}
	});
	return {
		...cite(page),
		source,
		start,
		total,
		analysis,
		items,
		next: skip + take < total ? skip + take : null,
	};
}
