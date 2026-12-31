import { findTerm, fold, type Terms } from "./page-text.mts";

const similar = new Map(
	Array.from("力口二卜夕工八一", (character, index) => [
		character,
		"カロニトタエハー".charAt(index),
	]),
);

const lookalikes =
	/(?!口コミ|力コブ|[一二八](?:キロ|メートル|トン|ヘクタール|ドル|センチ|ミリ|グラム|リットル|パーセント))(?:(?<=[ァ-ヺー])[力口二卜夕工八一](?=[ァ-ヺー])|(?<![\p{Ideographic}ァ-ヺー])[力口二卜夕工八](?=[ァ-ヺー]{2}))/gu;

const doubled = /(?<!。)。。(?!。)|(?<!、)、、(?!、)/gu;
const missingGlyph =
	/[〓\ufffd]|(?<=[\p{Ideographic}ぁ-ゖァ-ヺー]{3})□(?=[\p{Ideographic}ぁ-ゖァ-ヺー]{3})/gu;

const mixedNumber = /(?<=[0-9])[o〇](?=[0-9])/gu;
const visible = (text: string) => fold(text.replace(/^[^\S\r\n]*□/gmu, "•"));
const printedOxide =
	/(?<![\p{Script=Latin}\p{M}\p{N}\p{Cf}_])(?:(?:Al|Fe|Cr)(?:2O3|₂O₃)|Fe(?:3O4|₃O₄)|P(?:2O5|₂O₅))(?![\p{Script=Latin}\p{M}\p{N}\p{Cf}_]|[.,，．]\p{N})/gu;

function ruleText(text: string, folded: string, pattern: RegExp) {
	if (pattern !== mixedNumber || !text.includes("O")) return folded;
	const marked = text.replace(printedOxide, (formula) =>
		formula.replace("O", "•"),
	);
	return marked === text ? folded : visible(marked);
}

export function* bracketSpans(input: string) {
	const text = input.replace(/「[^「」]{1,240}」/gu, (quote) =>
		/[a-z_$]\w*\.\w+\(/u.test(quote) ? quote.replace(/[()]/gu, " ") : quote,
	);
	const pairs = "「」『』〈〉《》【】〔〕()[]";
	const openings: number[] = [];
	for (let offset = 0; offset < text.length; offset++) {
		const mark = text.charAt(offset);
		const index = pairs.indexOf(mark);
		if (index < 0) continue;
		if (
			mark === ")" &&
			text.charAt(openings.at(-1) ?? -1) !== "(" &&
			(/[0-9]$/u.test(text.charAt(offset - 1)) ||
				/[「『][a-z]$/u.test(text.slice(Math.max(0, offset - 2), offset)))
		)
			continue;
		if (index % 2 === 0) {
			openings.push(offset);
			continue;
		}
		const opening = openings.pop();
		if (opening === undefined) continue;
		const expected = pairs.charAt(pairs.indexOf(text.charAt(opening)) + 1);
		if (expected !== mark)
			yield { start: offset, end: offset + 1, opening, expected };
	}
}
function countPairs(text: string) {
	let count = 0;
	for (const _pair of bracketSpans(text)) count++;
	return count;
}

const patterns = new Map([
	["number", mixedNumber],
	["unreadable", missingGlyph],
	["lookalike", lookalikes],
	["doubled", doubled],
]);
export interface FindingSpan {
	start: number;
	end: number;
	opening?: number;
	expected?: string;
}
export function* findingSpans(
	text: string,
	kind: string,
): Generator<FindingSpan> {
	const folded = visible(text);
	if (kind === "bracket") {
		yield* bracketSpans(folded);
		return;
	}
	const pattern = patterns.get(kind);
	if (pattern)
		for (const hit of ruleText(text, folded, pattern).matchAll(pattern))
			yield { start: hit.index, end: hit.index + hit[0].length };
}
export function firstFinding(text: string, kind: string) {
	const hit = findingSpans(text, kind).next().value;
	return hit ? { start: hit.start, end: hit.end } : null;
}

export function findings(text: string): Record<string, number> {
	const folded = visible(text);
	const count = (pattern: RegExp) =>
		ruleText(text, folded, pattern).match(pattern)?.length ?? 0;
	return {
		empty: Number(!folded),
		doubled: count(doubled),
		lookalike: count(lookalikes),
		unreadable: count(missingGlyph),
		bracket: countPairs(folded),
		number: count(mixedNumber),
	};
}

export interface Reading {
	text: string;
	source: (start: number, end: number) => string;
}

export function checkReading(folded: string): Reading | null {
	const kana = (letter: string) => similar.get(letter) ?? letter;
	const removed: number[] = [];
	const text = folded
		.replace(lookalikes, kana)
		.replace(doubled, (pair: string, offset: number) => {
			removed.push(offset - removed.length);
			return pair.charAt(0);
		});
	if (text === folded) return null;
	const original = (index: number) =>
		index + removed.filter((offset) => offset < index).length;
	return {
		text,
		source: (start, end) => folded.slice(original(start), original(end)),
	};
}

type Check = (folded: string, reading: Reading | null) => string | undefined;

function gaps(word: string): string[] {
	if (!/^[\p{Ideographic}ぁ-ゖァ-ヺー]{7,40}$/u.test(word)) return [];
	const letters = Array.from(word);
	const candidates = new Set<string>();
	for (let i = 3; i < letters.length - 3; i++) {
		const left = letters.slice(0, i).join("");
		const right = letters.slice(i + 1).join("");
		const letter = letters[i];
		if (!letter || /[無不非未否]/u.test(letter)) continue;
		for (const gap of ["", "〓", "�", "□", letter + letter])
			candidates.add(left + gap + right);
	}
	return Array.from(candidates);
}

export function checkQuery(terms: Terms | null): Check | null {
	if (
		!terms?.spellings ||
		Array.from(terms.exact).length < 3 ||
		/[\p{Number}〇一二三四五六七八九十百千万億兆]/u.test(terms.exact)
	)
		return null;
	const variants = gaps(terms.exact);
	const prefix = Array.from(terms.exact).slice(0, 3).join("");
	return (folded, reading) => {
		if (reading) {
			const match = findTerm(reading.text, terms);
			if (match) return reading.source(match.start, match.end);
		}
		if (!variants.length || !folded.includes(prefix)) return undefined;
		return variants.find((candidate) => folded.includes(candidate));
	};
}
