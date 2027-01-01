import type { Page } from "./corpus.mts";
import type { rankChanges } from "./revision-ranking.mts";

type Candidate = ReturnType<typeof rankChanges>["rows"][number];
export function groupKey(row: Candidate, sameBook: boolean) {
	const { page, text, start, end, left, right, output } = row;
	return {
		left,
		input: text.slice(start, end),
		right,
		output,
		...(sameBook ? { book: page.book } : {}),
	};
}
interface Group {
	group: ReturnType<typeof groupKey>;
	first: Candidate;
	matches: number;
	pages: Set<Page>;
	sameEdit: number | null;
}
export function groupCandidates(
	rows: Candidate[],
	sameBook: boolean,
	matched: Set<Candidate> | null,
) {
	const groups = new Map<string, Group>();
	for (const row of rows) {
		const group = groupKey(row, sameBook);
		const key = JSON.stringify(group);
		const item = groups.get(key) ?? {
			group,
			first: row,
			matches: 0,
			pages: new Set<Page>(),
			sameEdit: matched ? 0 : null,
		};
		item.matches++;
		item.pages.add(row.page);
		if (item.sameEdit !== null && matched?.has(row)) item.sameEdit++;
		groups.set(key, item);
	}
	return Array.from(groups.values());
}
