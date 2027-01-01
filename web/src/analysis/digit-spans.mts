import { clusters } from "./pages.mts";
import { readingAt } from "./reading-contexts.mts";
import type { ReadingLayout } from "./reading-layout.mts";

export interface DigitFilter {
	digits?: string;
	layout?: ReadingLayout;
	neighbors?: "hiragana" | "other" | "all";
	left?: string;
	right?: string;
}

const hiragana = /^[ぁ-ゖ][\u3099\u309a]?$/u;
export function* digitSpans(text: string, filter: DigitFilter) {
	const { digits, layout = "inline", neighbors = "hiragana" } = filter;
	const a = filter.left?.normalize("NFC"),
		b = filter.right?.normalize("NFC");
	let parts: Intl.Segments | undefined;
	for (const { 0: match, index } of text.matchAll(/[0-9０-９]+/gu)) {
		if (match.length > 4) continue;
		const token = match.normalize("NFKC");
		if (digits !== undefined && digits !== token) continue;
		parts ??= clusters.segment(text);
		const row = readingAt(text, parts, index, index + match.length, 1, layout);
		if (!row) continue;
		const { left, right, at } = row;
		if ((a && left !== a) || (b && right !== b)) continue;
		const both = hiragana.test(left) && hiragana.test(right);
		if (neighbors !== "all" && both !== (neighbors === "hiragana")) continue;
		yield { left, digits: token, right, pattern: left + token + right, at };
	}
}
