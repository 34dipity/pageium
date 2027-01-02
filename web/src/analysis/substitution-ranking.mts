import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";
import { otherPages, type Phrase } from "./revision-support.mts";
import { indexInputs, inputHits } from "./substitution-matches.mts";

interface Filter {
	minPages: number;
	imported?: string;
	replacement?: string;
}

function permitted(
	text: string,
	start: number,
	end: number,
	input: string,
	output: string,
) {
	return (
		!/^\p{sc=Katakana}$/u.test(input) ||
		!/^\p{sc=Hiragana}/u.test(output) ||
		/\p{sc=Hiragana}[\s\S]{0,6}$/u.test(
			text.slice(Math.max(0, start - 14), start),
		) ||
		/^[\s\S]{0,6}\p{sc=Hiragana}/u.test(text.slice(end, end + 14))
	);
}

export function occurrences(
	phrases: Map<string, Phrase>,
	{ minPages, imported, replacement }: Filter,
	cost = { remaining: 2_000_000 },
) {
	const index = indexInputs(
		Array.from(phrases.values()).filter(({ input, forms }) => {
			if (imported !== undefined && input !== imported) return false;
			for (const [output, form] of forms)
				if (
					form.on.size >= minPages &&
					(replacement === undefined || replacement === output)
				)
					return true;
			return false;
		}),
	);
	return function* scan(page: Page, text: string) {
		const choices = new Map<Phrase, ReturnType<typeof otherPages>>();
		for (const { value, left, right, start, end } of inputHits(text, index)) {
			cost.remaining -= value.forms.size;
			if (cost.remaining < 0) throw new AnalysisError("scope");
			let eligible = choices.get(value);
			if (!eligible) {
				eligible = otherPages(value, page, minPages);
				choices.set(value, eligible);
			}
			for (const choice of eligible) {
				if (replacement !== undefined && replacement !== choice.output)
					continue;
				const input = value.input;
				if (permitted(text, start, end, input, choice.output))
					yield { page, text, start, end, left, right, input, ...choice };
			}
		}
	};
}
