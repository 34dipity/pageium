import type { Page } from "./corpus.mts";
import { japaneseLetter } from "./mark-fields.mts";
import { clusters } from "./pages.mts";
import { usesUnitOffsets } from "./reading-contexts.mts";
import type { Phrase } from "./revision-support.mts";

export function indexInputs(forms: Iterable<Phrase>) {
	const lengths = new Map<number, Set<number>>(),
		phrases = new Map<string, Phrase>();
	for (const value of forms) {
		const first = value.input.charCodeAt(0);
		const sizes = lengths.get(first) ?? new Set<number>();
		sizes.add(value.input.length);
		lengths.set(first, sizes);
		phrases.set(value.input, value);
	}
	return { phrases, lengths };
}

function calendar(text: string, start: number, end: number, input: string) {
	if (
		/^同[一二三四五]$/u.test(input) &&
		/^十[一二三四五六七八九]?分/u.test(text.slice(end, end + 3))
	)
		return true;
	if (
		text[start - 1] !== "月" ||
		text[end] !== "日" ||
		!/^[0-9０-９]{1,2}$/u.test(input)
	)
		return false;
	const month = /(?<![0-9])[0-9]{1,2}$/u.exec(
		text
			.slice(Math.max(0, start - 4), start - 1)
			.replace(/[０-９]/gu, (c) => c.normalize("NFKC")),
	);
	if (!month || Number(month[0]) < 1 || Number(month[0]) > 12) return false;
	const day = Number(input.normalize("NFKC"));
	return (
		day >= 1 &&
		day <= 31 &&
		!/^[\p{L}\p{M}\p{Nd}]/u.test(text.slice(end + 1, end + 3))
	);
}

export function* inputHits(
	text: string,
	{ lengths, phrases }: ReturnType<typeof indexInputs>,
) {
	if (!lengths.size) return;
	const parts = usesUnitOffsets(text) ? undefined : clusters.segment(text);
	for (let start = 1; start < text.length - 1; start++) {
		const sizes = lengths.get(text.charCodeAt(start));
		if (!sizes) continue;
		const before = parts?.containing(start - 1);
		if (before && before.index + before.segment.length !== start) continue;
		const left = before?.segment ?? text.charAt(start - 1);
		if (!japaneseLetter(left)) continue;
		for (const size of sizes) {
			const end = start + size;
			if (end >= text.length) continue;
			const value = phrases.get(text.slice(start, end));
			if (!value) continue;
			const after = parts?.containing(end);
			if (after && after.index !== end) continue;
			const right = after?.segment ?? text.charAt(end);
			if (!japaneseLetter(right) || calendar(text, start, end, value.input))
				continue;
			yield { value, left, right, start, end };
		}
	}
}

export function frequentPairs(
	pages: Page[],
	index: ReturnType<typeof indexInputs>,
	max: number,
) {
	const counted = new Map<string, { last: Page; pages: number }>();
	const skip = new Set<string>();
	if (!index.lengths.size || pages.length <= max + 1) return skip;
	function record(pair: string, page: Page) {
		if (skip.has(pair)) return;
		const seen = counted.get(pair);
		if (!seen) {
			if (counted.size + skip.size < 500_000)
				counted.set(pair, { last: page, pages: 1 });
			return;
		}
		if (seen.last === page) return;
		seen.last = page;
		seen.pages++;
		if (seen.pages > max + 1) {
			counted.delete(pair);
			skip.add(pair);
		}
	}
	for (const page of pages) {
		for (const { left, value, right } of inputHits(page.text, index)) {
			record(left + value.input, page);
			record(value.input + right, page);
		}
	}
	return skip;
}
