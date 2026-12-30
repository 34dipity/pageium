import { findings } from "../recognition.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { cite } from "./pages.mts";

const controls = /(?![\n\r\t\f])\p{Cc}/gu;
const direction = /\p{Bidi_Control}/gu;
const samples: Record<string, RegExp> = {
	control: controls,
	direction,
	doubled: /(?<!。)。。(?!。)|(?<!、)、、(?!、)/gu,
	unreadable: /[〓\ufffd]/gu,
};

export function quality(
	pages: Page[],
	kind: string | undefined,
	skip: number,
	take: number,
) {
	const counts: Record<string, number> = {};
	const items = [];
	let total = 0;
	for (const page of pages) {
		const flags = {
			...findings(page.text),
			control: page.text.match(controls)?.length ?? 0,
			direction: page.text.match(direction)?.length ?? 0,
		};
		const issues = Object.entries(flags).filter(([, n]) => n);
		for (const [key, n] of issues) counts[key] = (counts[key] ?? 0) + n;
		if (!issues.some(([key]) => !kind || key === kind)) continue;
		if (total++ < skip || items.length >= take) continue;
		const issue = kind ?? issues.find(([key]) => samples[key])?.[0];
		const pattern = issue ? samples[issue] : undefined;
		const at = pattern ? page.text.matchAll(pattern).next().value : null;
		const passage = at
			? excerpt(page, at.index, at.index + at[0].length)
			: { ...cite(page), start: null, end: null, match: null };
		items.push({ ...passage, flags: Object.fromEntries(issues) });
	}
	return {
		counts,
		total,
		items,
		next: skip + take < total ? skip + take : null,
	};
}
