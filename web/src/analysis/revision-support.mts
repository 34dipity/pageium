import assert from "node:assert/strict";
import type { Page } from "./corpus.mts";
import { clusters } from "./pages.mts";
import { AnalysisError } from "./problems.mts";
import { phraseChange } from "./revision-context.mts";
import { type Difference, differences } from "./revision-spans.mts";

type Change = NonNullable<ReturnType<typeof phraseChange>>;
interface Form {
	count: number;
	on: Map<Page, { first: Difference; count: number }>;
}
export interface Phrase {
	left: string;
	right: string;
	input: string;
	forms: Map<string, Form>;
}
export interface Criteria {
	width: number;
	kind: "all" | "replacement" | "insertion" | "deletion";
	evidence: "selection" | "same_book";
}
function record(
	phrases: Map<string, Phrase>,
	change: Change,
	delta: Difference,
) {
	const { left, right, input, output } = change,
		key = `${left}${input}${right}`;
	const phrase = phrases.get(key) ?? {
		left,
		right,
		input,
		forms: new Map<string, Form>(),
	};
	const form = phrase.forms.get(output) ?? {
		count: 0,
		on: new Map<Page, { first: Difference; count: number }>(),
	};
	const item = form.on.get(delta.page) ?? { count: 0, first: delta };
	item.count++;
	form.count++;
	form.on.set(delta.page, item);
	phrase.forms.set(output, form);
	phrases.set(key, phrase);
}
export function training(
	pages: Page[],
	{ width, kind, evidence }: Criteria,
	select: (edit: Change) => Change | undefined = (edit) => edit,
) {
	const groups = new Map<string, Map<string, Phrase>>(),
		coarse = new Set<Page>();
	let indexed = 0;
	for (const page of pages) {
		if (page.original === undefined || page.original === page.text) continue;
		const before = clusters.segment(page.original),
			after = clusters.segment(page.text);
		for (const delta of differences([page])) {
			if (delta.coarse) {
				coarse.add(page);
				continue;
			}
			const aligned = phraseChange({ delta, width, before, after });
			const change = aligned && select(aligned);
			if (!change) continue;
			const action = !change.input
				? "insertion"
				: !change.output
					? "deletion"
					: "replacement";
			if (kind !== "all" && kind !== action) continue;
			if (++indexed > 50000) throw new AnalysisError("scope");
			const key = evidence === "selection" ? "" : page.book;
			const phrases = groups.get(key) ?? new Map<string, Phrase>();
			record(phrases, change, delta);
			groups.set(key, phrases);
		}
	}
	return { groups, coarse, indexed };
}
export function otherPages(phrase: Phrase, target: Page, minPages: number) {
	const eligible = [];
	let supported = 0;
	for (const [output, { on, count }] of phrase.forms) {
		const excluded = on.get(target);
		const pages = on.size - Number(!!excluded);
		if (!pages) continue;
		supported++;
		if (pages < minPages) continue;
		const samples = on.values();
		const first = samples.next().value;
		const sample = (first === excluded ? samples.next().value : first)?.first;
		assert(sample);
		eligible.push({
			output,
			pages,
			count: count - (excluded?.count ?? 0),
			sample,
		});
	}
	return eligible.map((item) => ({ ...item, competing: supported - 1 }));
}
