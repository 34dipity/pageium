import { fold } from "../page-text.mts";
import { findings, firstFinding } from "../recognition.mts";
import { sourceSpan } from "./alignment.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { cite } from "./pages.mts";

export const controls = /(?![\n\r\t\f])\p{Cc}/gu;
export const direction = /\p{Bidi_Control}/gu;
function locate(text: string, kind: string) {
	const direct =
		kind === "control" ? controls : kind === "direction" ? direction : null;
	if (direct) {
		const hit = text.matchAll(direct).next().value;
		return hit ? { start: hit.index, end: hit.index + hit[0].length } : null;
	}
	const hit = firstFinding(text, kind);
	return hit ? sourceSpan(text, hit, fold) : null;
}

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
		const issue = kind ?? issues[0]?.[0];
		const at = issue ? locate(page.text, issue) : null;
		const passage = at
			? excerpt(page, at.start, at.end)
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
