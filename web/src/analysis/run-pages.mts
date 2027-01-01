import { characterRuns } from "./character-runs.mts";
import type { Page } from "./corpus.mts";
import { readings } from "./reading-forms.mts";
import { citeRun, type Hit, type Options } from "./text-runs.mts";

type Order = "density" | "characters" | "runs";

export function runPages(
	selection: Page[],
	options: Options,
	order: Order = "density",
) {
	const { source, skip, take } = options;
	const books = new Set<string>();
	const rows = [];
	let total = 0,
		characters = 0;
	let longest: Hit | null = null;
	for (const page of readings(selection, source)) {
		const scan = characterRuns(page.text, options);
		let step = scan.next(),
			runs = 0,
			matched = 0;
		let best: Hit | undefined;
		while (!step.done) {
			const run = step.value;
			runs++;
			matched += run.length;
			if (!best || run.length > best.length) best = { page, ...run };
			step = scan.next();
		}
		if (!best) continue;
		books.add(page.book);
		total += runs;
		characters += matched;
		if (!longest || best.length > longest.length) longest = best;
		rows.push({ runs, characters: matched, pageCharacters: step.value, best });
	}
	rows.sort((a, b) =>
		order === "density"
			? b.characters * a.pageCharacters - a.characters * b.pageCharacters
			: b[order] - a[order],
	);
	return {
		source,
		view: "pages",
		order,
		total,
		pages: rows.length,
		books: books.size,
		characters,
		longest: longest && citeRun(longest, source),
		items: rows
			.slice(skip, skip + take)
			.map(({ runs, characters, pageCharacters, best }) => ({
				runs,
				characters,
				pageCharacters,
				density: characters / pageCharacters,
				longest: citeRun(best, source),
			})),
		next: skip + take < rows.length ? skip + take : null,
	};
}
