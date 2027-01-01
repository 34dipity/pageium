import { japaneseLetter } from "./mark-fields.mts";
import type { Difference } from "./revision-spans.mts";

interface Window {
	delta: Difference;
	width: number;
	before: Intl.Segments;
	after: Intl.Segments;
}
export const short = (s: string) =>
	!/[\p{Cf}\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(s) && Array.from(s).length <= 4;
export function phraseChange({ delta, width, before, after }: Window) {
	const { original, page, originalStart, originalEnd, start, end } = delta;
	if (delta.coarse || originalEnd - originalStart > 8 || end - start > 8)
		return;
	const input = original.slice(originalStart, originalEnd);
	const output = page.text.slice(start, end);
	if (!short(input) || !short(output)) return;
	let left = 0,
		right = 0;
	for (let i = 0; i < width; i++) {
		const a = before.containing(originalStart - left - 1)?.segment;
		const b = before.containing(originalEnd + right)?.segment;
		if (
			!a ||
			!b ||
			!japaneseLetter(a) ||
			!japaneseLetter(b) ||
			a !== after.containing(start - left - 1)?.segment ||
			b !== after.containing(end + right)?.segment
		)
			return;
		left += a.length;
		right += b.length;
	}
	return {
		left: original.slice(originalStart - left, originalStart),
		right: original.slice(originalEnd, originalEnd + right),
		input,
		output,
	};
}
