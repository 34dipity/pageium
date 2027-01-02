import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";
import { otherPages, type Phrase } from "./revision-support.mts";
import { phraseEvidence } from "./substitution-evidence.mts";
import { substitutionForms } from "./substitution-forms.mts";
import {
	frequentPairs,
	indexInputs,
	inputHits,
} from "./substitution-matches.mts";

interface Options extends Filter {
	maxPairPages: number;
	evidence: "selection" | "same_book";
	target: "current" | "original" | "unreviewed";
}

interface Filter {
	maxPairPages?: number;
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
	{ minPages, imported, replacement, maxPairPages = 2 }: Filter,
	cost = { remaining: 2_000_000 },
	scope: Page[] = [],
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
	const skip = frequentPairs(scope, index, maxPairPages);
	return function* scan(page: Page, text: string) {
		const choices = new Map<Phrase, ReturnType<typeof otherPages>>();
		for (const { value, left, right, start, end } of inputHits(text, index)) {
			if (skip.has(left + value.input) || skip.has(value.input + right))
				continue;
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

export function evidenceFor(
	hit: {
		left: string;
		input: string;
		right: string;
		output: string;
		pages: number;
	},
	lookup: ReturnType<ReturnType<typeof phraseEvidence>>,
	max: number,
) {
	const { left, input, right, output } = hit;
	const leftPages = lookup(left + input).pages,
		rightPages = lookup(input + right).pages;
	if (leftPages > max || rightPages > max) return;
	const observed = lookup(left + input + right).pages;
	const { pages: proposed, sample: phrase } = lookup(left + output + right);
	if (proposed < 2 * (observed + 1) || !phrase) return;
	return {
		observed,
		proposed,
		phrase,
		leftPages,
		rightPages,
		score: (hit.pages * proposed) / (observed + 1),
	};
}

export function rankSubstitutions(pages: Page[], a: Options) {
	const { groups, indexed, coarse } = substitutionForms(pages, a.evidence);
	const cost = { remaining: 2_000_000 };
	const order = new Map(pages.map((p, i) => [p, i]));
	const rows = [];
	let targets = 0;
	const scopes = new Map<string, Page[]>();
	for (const page of pages) {
		const key = a.evidence === "selection" ? "" : page.book;
		const group = scopes.get(key) ?? [];
		group.push(page);
		scopes.set(key, group);
	}
	for (const [key, scope] of scopes) {
		const scan = occurrences(groups.get(key) ?? new Map(), a, cost, scope);
		const eligible = new Map<Page, string>();
		const terms = new Set<string>();
		for (const page of scope) {
			if (a.target === "unreviewed" && page.original !== undefined) continue;
			if (a.target === "original" && coarse.has(page)) continue;
			const text = a.target === "original" ? page.original : page.text;
			if (text === undefined) continue;
			targets++;
			for (const { left, right, input, output } of scan(page, text)) {
				eligible.set(page, text);
				terms.add(left + input).add(input + right);
				terms.add(left + input + right).add(left + output + right);
				if (terms.size > 500_000) throw new AnalysisError("scope");
			}
		}
		if (!terms.size) continue;
		const evidence = phraseEvidence(scope, terms);
		for (const [page, text] of eligible) {
			const lookup = evidence(page);
			for (const hit of scan(page, text)) {
				const row = evidenceFor(hit, lookup, a.maxPairPages);
				if (!row) continue;
				rows.push({ ...hit, ...row });
				if (rows.length > 50_000) throw new AnalysisError("scope");
			}
		}
	}
	rows.sort(
		(x, y) =>
			y.score - x.score ||
			y.pages - x.pages ||
			y.proposed - x.proposed ||
			(order.get(x.page) ?? 0) - (order.get(y.page) ?? 0) ||
			x.start - y.start ||
			x.end - y.end ||
			(x.output < y.output ? -1 : x.output > y.output ? 1 : 0),
	);
	return { rows, targets, indexed, coarse: coarse.size };
}
