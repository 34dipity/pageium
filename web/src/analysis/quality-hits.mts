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
type Layout = "all" | "independent" | "joined";

function* lineFindings(text: string, kind: string) {
	let offset = 0;
	for (const [line] of text.matchAll(/[^\r\n\u2028\u2029]+/gu)) {
		for (const { start, end, opening } of findingSpans(line, kind)) {
			yield {
				start: offset + start,
				end: offset + end,
				opening: opening === undefined ? undefined : offset + opening,
			};
		}
		offset += fold(line).length;
	}
}

function* selected(text: string, kind: string, layout: Layout) {
	const hits = spans(text, kind);
	if (layout === "all") {
		yield* hits;
		return;
	}
	if (
		kind === "empty" ||
		kind === "control" ||
		kind === "direction" ||
		!/[\r\n\u2028\u2029]/u.test(text)
	) {
		if (layout === "independent") yield* hits;
		return;
	}
	const lines = lineFindings(text, kind);
	let line: ReturnType<typeof lines.next> | undefined;
	for (const span of hits) {
		if (!span) continue;
		line ??= lines.next();
		while (!line.done && line.value.start < span.start) line = lines.next();
		const same =
			!line.done &&
			line.value.start === span.start &&
			line.value.end === span.end &&
			line.value.opening === span.opening;
		if (same === (layout === "independent")) yield span;
	}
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
	layout: Layout = "all",
) {
	const items = [];
	let total = 0,
		found = 0;
	for (const page of pages) {
		let first = true;
		for (const s of selected(page.text, kind, layout)) {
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
