import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";
import { indexPhrases, literalHits } from "./revision-matches.mts";
import {
	type Criteria,
	otherPages,
	type Phrase,
	training,
} from "./revision-support.mts";

interface Selection extends Criteria {
	minPages: number;
	imported?: string;
	replacement?: string;
	spacing?: "all" | "exclude" | "only";
	target: "current" | "original" | "unreviewed";
}

function spacingFilter(
	input: string,
	output: string,
	spacing: Selection["spacing"],
) {
	if (!spacing || spacing === "all") return true;
	const same = input.replace(/\p{Zs}/gu, "") === output.replace(/\p{Zs}/gu, "");
	return same === (spacing === "only");
}

function searchable(phrases: Map<string, Phrase>, a: Selection) {
	return indexPhrases(
		Array.from(phrases).filter(([, phrase]) => {
			if (a.imported !== undefined && a.imported !== phrase.input) return false;
			for (const [output, form] of phrase.forms)
				if (
					form.on.size >= a.minPages &&
					(a.replacement === undefined || output === a.replacement)
				)
					return true;
			return false;
		}),
	);
}

export function rankChanges(pages: Page[], a: Selection) {
	const { groups, indexed, coarse } = training(pages, a);
	const indexes = new Map(
		Array.from(groups, ([key, phrases]) => [key, searchable(phrases, a)]),
	);
	let targets = 0,
		comparisons = 0;
	const rows = [];
	for (const [order, page] of pages.entries()) {
		if (a.target === "unreviewed" && page.original !== undefined) continue;
		if (a.target === "original" && coarse.has(page)) continue;
		const text = a.target === "original" ? page.original : page.text;
		if (text === undefined) continue;
		targets++;
		const index = indexes.get(a.evidence === "selection" ? "" : page.book);
		if (!index) continue;
		const seen = new Map<Phrase, ReturnType<typeof otherPages>>();
		for (const { at, value } of literalHits(text, index)) {
			let choices = seen.get(value);
			if (!choices) {
				comparisons += value.forms.size;
				if (comparisons > 500000) throw new AnalysisError("scope");
				choices = otherPages(value, page, a.minPages).filter(
					({ output }) =>
						(a.replacement === undefined || a.replacement === output) &&
						spacingFilter(value.input, output, a.spacing),
				);
				seen.set(value, choices);
			}
			if (rows.length + choices.length > 50000)
				throw new AnalysisError("scope");
			const { left, input, right } = value;
			const start = at + left.length,
				end = start + input.length;
			for (const choice of choices)
				rows.push({ page, order, text, start, end, left, right, ...choice });
		}
	}
	rows.sort(
		(x, y) =>
			y.pages - x.pages ||
			y.count - x.count ||
			x.order - y.order ||
			x.start - y.start ||
			x.end - y.end ||
			(x.output < y.output ? -1 : x.output > y.output ? 1 : 0),
	);
	return { indexed, coarse: coarse.size, targets, rows };
}
