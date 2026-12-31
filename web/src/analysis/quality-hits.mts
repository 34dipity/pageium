import { fold } from "../page-text.mts";
import { type FindingSpan, findingSpans } from "../recognition.mts";
import { sourceSpan } from "./alignment.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { cite } from "./pages.mts";
import { controls, direction } from "./quality.mts";

function* spans(text: string, kind: string): Generator<FindingSpan | null> {
	if (kind === "empty") {
		if (!fold(text)) yield null;
		return;
	}
	const raw =
		kind === "control" ? controls : kind === "direction" ? direction : null;
	if (!raw) {
		yield* findingSpans(text, kind);
		return;
	}
	for (const hit of text.matchAll(raw))
		yield { start: hit.index, end: hit.index + hit[0].length };
}
function hit(p: Page, kind: string, r: FindingSpan | null) {
	const at = (s: FindingSpan) => {
		const span =
			kind === "control" || kind === "direction"
				? s
				: sourceSpan(p.text, s, fold);
		if (!span) throw new Error("Missing source span");
		return excerpt(p, span.start, span.end);
	};
	const ref = r ? at(r) : { ...cite(p), start: null, end: null, match: null };
	const opening = r?.opening;
	return {
		...ref,
		kind,
		opening:
			opening === undefined
				? undefined
				: at({ start: opening, end: opening + 1 }),
		expected: r?.expected,
	};
}
export function qualityHits(
	pages: Page[],
	kind: string,
	skip: number,
	take: number,
) {
	const items = [];
	let total = 0,
		found = 0;
	for (const page of pages) {
		let first = true;
		for (const s of spans(page.text, kind)) {
			if (first) found++;
			first = false;
			if (total++ >= skip && items.length < take)
				items.push(hit(page, kind, s));
		}
	}
	return {
		total,
		pages: found,
		next: skip + take < total ? skip + take : null,
		items,
	};
}
