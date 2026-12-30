import { fold, readTerms } from "../page-text.mts";
import { checkQuery, checkReading } from "../recognition.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { query as validQuery } from "./fields.mts";
import { matches, phrase } from "./matches.mts";

type Sample = ReturnType<typeof excerpt>;
interface Form {
	spelling: string;
	pages: number;
	count: number;
	sample: Sample;
}

export function spellings(
	input: Page[],
	query: string,
	skip: number,
	take: number,
) {
	const target = phrase(query, "variants");
	const check = checkQuery(readTerms(query));
	const forms = new Map<string, Form>();
	const suspects: Sample[] = [];
	let occurrences = 0,
		suspectPages = 0;
	for (const page of input) {
		const seen = new Set<string>();
		for (const { start, end } of matches(page.text, target)) {
			const spelling = fold(page.text.slice(start, end));
			const row = forms.get(spelling) ?? {
				spelling,
				count: 0,
				pages: 0,
				sample: excerpt(page, start, end),
			};
			if (!seen.has(spelling)) row.pages++;
			seen.add(spelling);
			occurrences++;
			row.count++;
			forms.set(spelling, row);
			if (forms.size > 4096) throw new Error("Select fewer books");
		}
		if (!check) continue;
		const text = fold(page.text);
		const guess = check(text, checkReading(text));
		if (!guess || seen.has(guess) || !validQuery.accepts(guess)) continue;
		const hit = matches(page.text, phrase(guess, "normalized")).next().value;
		if (hit && suspectPages++ >= skip && suspects.length < take)
			suspects.push(excerpt(page, hit.start, hit.end));
	}
	const ranked = [...forms.values()].sort((a, b) => b.count - a.count);
	const end = skip + take;
	return {
		occurrences,
		total: ranked.length,
		forms: ranked.slice(skip, end),
		suspectPages,
		suspects,
		next: end < Math.max(suspectPages, ranked.length) ? end : null,
	};
}
