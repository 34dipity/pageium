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
export function* borders(text: string, filter: Selection): Generator<Border> {
	const { mark, script } = filter;
	if (mark && !text.includes(mark)) return;
	const a = filter.left?.normalize("NFC"),
		b = filter.right?.normalize("NFC");
	let start = -1,
		from = 0,
		previous = "";
	for (const { segment, index } of clusters.segment(text)) {
		if (!japaneseLetter(segment) || (script === "kana" && !kana.test(segment)))
			continue;
		if (
			start >= 0 &&
			index - start === mark.length &&
			text.startsWith(mark, start)
		) {
			const left = previous.normalize("NFC"),
				right = segment.normalize("NFC");
			if ((!a || left === a) && (!b || right === b)) {
				yield {
					left,
					right,
					from,
					start,
					end: index,
					to: index + segment.length,
				};
			}
		}
		from = index;
		start = index + segment.length;
		previous = segment;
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
