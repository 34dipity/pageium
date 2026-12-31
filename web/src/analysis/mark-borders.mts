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
