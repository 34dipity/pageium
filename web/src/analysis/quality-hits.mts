import { fold } from "../page-text.mts";
import { type FindingSpan, findingSpans } from "../recognition.mts";
import { sourceSpan } from "./alignment.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { linePosition, type Position } from "./line-position.mts";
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

function withinLine(text: string, kind: string) {
	if (
		kind === "empty" ||
		kind === "control" ||
		kind === "direction" ||
		!/[\r\n\u2028\u2029]/u.test(text)
	)
		return () => true;
	const lines = lineFindings(text, kind);
	let line: ReturnType<typeof lines.next> | undefined;
	return (span: FindingSpan | null) => {
		if (!span) return true;
		line ??= lines.next();
		while (!line.done && line.value.start < span.start) line = lines.next();
		return (
			!line.done &&
			line.value.start === span.start &&
			line.value.end === span.end &&
			line.value.opening === span.opening
		);
	};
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
	position: Position | "all" = "all",
) {
	const items = [];
	const byPosition = { spacedStart: 0, unspacedStart: 0, inline: 0 };
	const byLayout = { joined: 0, independent: 0 };
	let total = 0,
		found = 0;
	for (const page of pages) {
		let first = true;
		const locate = position === "all" ? null : linePosition(page.text);
		const check = layout === "all" ? null : withinLine(page.text, kind);
		for (const s of spans(page.text, kind)) {
			if (check) {
				const group = check(s) ? "independent" : "joined";
				byLayout[group]++;
				if (layout !== group) continue;
			}
			if (locate && s) {
				const group = locate(s.start);
				byPosition[group]++;
				if (group !== position) continue;
			}
			if (first) found++;
			first = false;
			if (total++ >= skip && items.length < take)
				items.push(hit(page, kind, s));
		}
	}
	return {
		...(layout === "all" ? {} : { byLayout }),
		...(position === "all" ? {} : { byPosition }),
		total,
		pages: found,
		next: skip + take < total ? skip + take : null,
		items,
	};
}
