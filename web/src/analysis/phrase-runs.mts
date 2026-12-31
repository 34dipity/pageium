import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice, integer } from "./fields.mts";
import { maxPeriod, phrasePeriods } from "./phrase-periods.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";
import { onPages } from "./scope.mts";

type Run =
	ReturnType<typeof phrasePeriods> extends Generator<infer R> ? R : never;
function citeRun(page: Page, run: Run, source: ReadingSource) {
	const { start, unitEnd, end } = run;
	return {
		...excerpt(page, start, end),
		...run,
		unit: unitEnd - start > 512 ? null : page.text.slice(start, unitEnd),
		source: page.original === undefined ? "current" : source,
	};
}
const script = {
	japanese: /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u,
	letters: /\p{L}/u,
	all: null,
};
export const phraseRuns = onPages(
	"phrase_runs",
	"Locate consecutive copies of a phrase on one line. Set min for complete copies and minPeriod for grapheme clusters in the shortest unit. The default finds units with Han, hiragana or katakana. Check the scan for printed repetitions.",
	{
		kind: choice(["japanese", "letters", "all"], "japanese"),
		min: integer(3, 16000000, 4),
		minPeriod: integer(2, maxPeriod, 2),
		source: choice(["current", "original"], "current"),
	},
	(selection, { kind, min, minPeriod, source, skip, take }) => {
		const pattern = script[kind];
		const items = [];
		const books = new Set<string>();
		let total = 0,
			pages = 0,
			longest: { page: Page; run: Run; length: number } | null = null;
		for (const page of readings(selection, source)) {
			let found = false;
			for (const run of phrasePeriods(page.text, minPeriod, min)) {
				if (pattern && !pattern.test(page.text.slice(run.start, run.unitEnd)))
					continue;
				if (!found) {
					pages++;
					books.add(page.book);
					found = true;
				}
				const length = run.period * run.copies + run.remainder;
				if (!longest || length > longest.length)
					longest = { page, run, length };
				if (total++ >= skip && items.length < take)
					items.push(citeRun(page, run, source));
			}
		}
		return {
			source,
			total,
			pages,
			books: books.size,
			items,
			longest: longest && citeRun(longest.page, longest.run, source),
			next: skip + take < total ? skip + take : null,
		};
	},
);
