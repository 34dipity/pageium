import assert from "node:assert/strict";
import type { Page } from "./corpus.mts";
import { japaneseLetter } from "./mark-fields.mts";
import { clusters } from "./pages.mts";
import {
	matchesBoundary,
	type ReadingBoundary,
} from "./reading-boundaries.mts";
import { matchesLayout, type ReadingLayout } from "./reading-layout.mts";

export interface Span {
	from: number;
	start: number;
	end: number;
	to: number;
}

const singleUnits =
	/^[\t\n -~×\u2010-\u2027\u2030-\u205e\u2100-\u218b\u2190-\u22ff\u2460-\u27bf\u3000-\u3029\u3030-\u303f\u3041-\u3096\u309b-\u30ff\u3400-\u9fff\ufe10-\ufe19\ufe30-\ufe4f\uff01-\uff5e\uff61-\uff9d]*$/u;

export function usesUnitOffsets(text: string) {
	return singleUnits.test(text);
}

function positions(text: string, parts?: Intl.Segments) {
	const direct = usesUnitOffsets(text);
	const offsets: number[] = [];
	let run = 0;
	const preceding = [0];
	function advance(char: string) {
		run = japaneseLetter(char) ? run + 1 : 0;
		preceding.push(run);
	}
	if (direct) {
		for (let i = 0; i < text.length; i++) advance(text.charAt(i));
	} else {
		for (const { index, segment } of parts ?? clusters.segment(text)) {
			offsets.push(index);
			advance(segment);
		}
		offsets.push(text.length);
	}
	function at(index: number) {
		if (direct) return index;
		const offset = offsets[index];
		assert(offset !== undefined);
		return offset;
	}
	function consecutive(end: number, length: number) {
		return (preceding[end] ?? 0) >= length;
	}
	const normalized = text.normalize("NFC") === text;
	function letters(from: number, to: number) {
		const value = text.slice(at(from), at(to));
		return normalized ? value : value.normalize("NFC");
	}
	function span(i: number, j: number, width: number): Span {
		return { from: at(i - width), start: at(i), end: at(j), to: at(j + width) };
	}
	return { consecutive, letters, span, size: preceding.length - 1 };
}

function borders(
	parts: Intl.Segments,
	start: number,
	end: number,
	width: number,
	boundary: ReadingBoundary,
): Span | undefined {
	let from = start;
	let to = end;
	for (let i = 0; i < width; i++) {
		const left = parts.containing(from - 1),
			right = parts.containing(to);
		if (
			!left ||
			left.index + left.segment.length !== from ||
			right?.index !== to ||
			!matchesBoundary(
				left.segment,
				right.segment,
				i === 0 ? boundary : "letters",
			)
		)
			return;
		from = left.index;
		to += right.segment.length;
	}
	return { from, start, end, to };
}

const lineBreak = /^(?:\r\n|[\r\n\u2028])$/u;
export function readingAt(
	text: string,
	parts: Intl.Segments,
	start: number,
	end: number,
	width: number,
	layout: ReadingLayout,
	boundary: ReadingBoundary = "letters",
) {
	let leftEnd = start,
		rightStart = end;
	if (layout !== "inline") {
		const left = parts.containing(start - 1);
		const right = parts.containing(end);
		if (left && lineBreak.test(left.segment)) leftEnd = left.index;
		if (right && lineBreak.test(right.segment))
			rightStart += right.segment.length;
		if (!matchesLayout(layout, leftEnd !== start, rightStart !== end)) return;
	}
	const at = borders(parts, leftEnd, rightStart, width, boundary);
	if (!at) return;
	return {
		left: text.slice(at.from, at.start).normalize("NFC"),
		right: text.slice(at.end, at.to).normalize("NFC"),
		at: { ...at, start, end },
	};
}

export function* aroundReading(
	text: string,
	reading: string,
	width: number,
	layout: ReadingLayout = "inline",
	segments?: Intl.Segments,
	boundary: ReadingBoundary = "letters",
) {
	let start = text.indexOf(reading);
	if (start < 0 || !reading) return;
	const parts = segments ?? clusters.segment(text);
	for (; start >= 0; start = text.indexOf(reading, start + 1)) {
		const end = start + reading.length;
		const hit = readingAt(text, parts, start, end, width, layout, boundary);
		if (hit) yield hit;
	}
}

function* besidePunctuation<T>(
	text: string,
	width: number,
	gap: number,
	contexts: ReadonlyMap<string, ReadonlyMap<string, T>>,
) {
	let next = width;
	for (const { index: mark } of text.matchAll(/\p{P}/gu)) {
		const last = Math.min(text.length - width, mark + 1);
		for (let start = Math.max(next, mark - gap); start <= last; start++) {
			const from = start - width;
			const matches = contexts.get(text.slice(from, start));
			if (!matches) continue;
			for (
				let end = start;
				end <= start + gap && end + width <= text.length;
				end++
			) {
				if (end > start && !japaneseLetter(text.charAt(end - 1))) break;
				const to = end + width;
				const context = matches.get(text.slice(end, to));
				if (context !== undefined)
					yield {
						context,
						form: text.slice(start, end),
						at: { from, start, end, to },
					};
			}
		}
		next = Math.max(next, last + 1);
	}
}

export function* betweenLetters<T>(
	text: string,
	width: number,
	gap: number,
	contexts: ReadonlyMap<string, ReadonlyMap<string, T>>,
	parts?: Intl.Segments,
	boundary: ReadingBoundary = "letters",
) {
	if (
		boundary === "punctuation" &&
		usesUnitOffsets(text) &&
		text.normalize("NFC") === text
	) {
		yield* besidePunctuation(text, width, gap, contexts);
		return;
	}
	const { consecutive, letters, span, size } = positions(text, parts);
	for (let i = width; i + width <= size; i++) {
		if (boundary === "letters" && !consecutive(i + width, 2 * width)) continue;
		const matches = contexts.get(letters(i - width, i));
		if (!matches) continue;
		for (let j = i; j <= i + gap && j + width <= size; j++) {
			if (
				boundary === "letters"
					? !consecutive(j + width, 2 * width + j - i)
					: !consecutive(j, j - i)
			)
				break;
			const context = matches.get(letters(j, j + width));
			if (context !== undefined)
				yield { context, form: letters(i, j), at: span(i, j, width) };
		}
	}
}

interface Comparison {
	layout?: ReadingLayout;
	boundary?: ReadingBoundary;
	reading: string;
	width: number;
	gap: number;
	evidence: "all" | "other_pages";
}
export function* alternatives<T>(
	pages: Page[],
	a: Comparison,
	pairs: ReadonlyMap<string, ReadonlyMap<string, T>>,
) {
	if (!pairs.size) return;
	const target = a.reading.normalize("NFC");
	for (const page of pages) {
		const parts =
			a.evidence === "other_pages" && page.text.includes(a.reading)
				? clusters.segment(page.text)
				: undefined;
		const excluded = new Set<T>();
		if (parts)
			for (const { left, right } of aroundReading(
				page.text,
				a.reading,
				a.width,
				a.layout,
				parts,
				a.boundary,
			)) {
				const seen = pairs.get(left)?.get(right);
				if (seen !== undefined) excluded.add(seen);
			}
		for (const hit of betweenLetters(
			page.text,
			a.width,
			a.gap,
			pairs,
			parts,
			a.boundary,
		)) {
			if (hit.form !== target && !excluded.has(hit.context))
				yield { ...hit, page };
		}
	}
}
