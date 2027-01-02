import type { Page } from "./corpus.mts";
import { differences } from "./revision-spans.mts";

interface Suggestion {
	page: Page;
	start: number;
	end: number;
	output: string;
}
export function agreement<Candidate extends Suggestion>(rows: Candidate[]) {
	const same = new Set<Candidate>();
	const targets = new Map<Page, Candidate[]>();
	for (const row of rows) {
		const selected = targets.get(row.page) ?? [];
		selected.push(row);
		targets.set(row.page, selected);
	}
	for (const [page, choices] of targets) {
		const edits = Array.from(differences([page]));
		for (const row of choices) {
			if (
				edits.some(
					(edit) =>
						edit.originalStart === row.start &&
						edit.originalEnd === row.end &&
						page.text.slice(edit.start, edit.end) === row.output,
				)
			)
				same.add(row);
		}
	}
	return same;
}
