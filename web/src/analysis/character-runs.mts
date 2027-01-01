import { clusters } from "./pages.mts";

export interface RunPattern {
	kind: "mixed" | "repeated";
	min: number;
	characters?: string;
}

export function* characterRuns(
	text: string,
	{ kind, min, characters }: RunPattern,
) {
	const set =
		characters === undefined
			? null
			: new Set(Array.from(clusters.segment(characters), (p) => p.segment));
	let pageCharacters = 0,
		length = 0,
		start = 0,
		previous = "";
	for (const { segment, index } of clusters.segment(text)) {
		pageCharacters++;
		const valid =
			set?.has(segment) ??
			(kind === "mixed"
				? /^[\p{Nd}\p{P}\p{Sm}○●〇━─ー]\p{M}*$/u.test(segment)
				: !/[\s\p{Cc}]/u.test(segment) && /[^\p{Cf}]/u.test(segment));
		if (!valid || (kind === "repeated" && segment !== previous)) {
			if (length >= min) yield { start, end: index, length };
			length = 0;
		}
		if (!valid) continue;
		if (!length) start = index;
		length++;
		previous = segment;
	}
	if (length >= min) yield { start, end: text.length, length };
	return pageCharacters;
}
