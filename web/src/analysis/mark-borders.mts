import { japaneseLetter } from "./mark-fields.mts";
import { clusters } from "./pages.mts";
export interface Border {
	from: number;
	start: number;
	end: number;
	to: number;
	left: string;
	right: string;
}
export interface Selection {
	mark: string;
	script?: "kana" | "japanese";
	left?: string;
	right?: string;
}
const kana = /^[\p{sc=Hiragana}\p{sc=Katakana}ーｰ]/u;
function* neighbors(text: string, mark: string) {
	const parts = clusters.segment(text);
	if (!mark) {
		let previous: Intl.SegmentData | undefined;
		for (const current of parts) {
			if (previous) yield [previous, current] as const;
			previous = current;
		}
		return;
	}
	for (
		let start = text.indexOf(mark);
		start >= 0;
		start = text.indexOf(mark, start + 1)
	) {
		const end = start + mark.length;
		const before = parts.containing(start - 1),
			after = parts.containing(end);
		if (
			before &&
			before.index + before.segment.length === start &&
			after?.index === end
		)
			yield [before, after] as const;
	}
}
export function* borders(text: string, filter: Selection): Generator<Border> {
	const { mark, script } = filter;
	if (mark && !text.includes(mark)) return;
	const a = filter.left?.normalize("NFC"),
		b = filter.right?.normalize("NFC");
	const accept = (s: string) =>
		japaneseLetter(s) && (script !== "kana" || kana.test(s));
	for (const [before, after] of neighbors(text, mark)) {
		if (!accept(before.segment) || !accept(after.segment)) continue;
		const left = before.segment.normalize("NFC"),
			right = after.segment.normalize("NFC");
		if ((!a || a === left) && (!b || b === right)) {
			const from = before.index,
				end = after.index;
			yield {
				left,
				right,
				from,
				start: end - mark.length,
				end,
				to: end + after.segment.length,
			};
		}
	}
}

export function* adjacentBorders(
	text: string,
	window: ReadonlyMap<string, Pick<Border, "left" | "right">>,
): Generator<Border> {
	if (text.normalize("NFC") !== text || window.size > 20) {
		for (const b of borders(text, { mark: "" }))
			if (window.has(b.left + b.right)) yield b;
		return;
	}
	const parts = clusters.segment(text);
	for (const [pair, { left, right }] of window) {
		for (
			let from = text.indexOf(pair);
			from >= 0;
			from = text.indexOf(pair, from + 1)
		) {
			const start = from + left.length;
			const a = parts.containing(from);
			if (
				a?.index === from &&
				a.segment === left &&
				parts.containing(start)?.segment === right
			)
				yield {
					left,
					right,
					from,
					start,
					end: start,
					to: start + right.length,
				};
		}
	}
}
