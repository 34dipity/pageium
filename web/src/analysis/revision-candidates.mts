import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice, integer, optional } from "./fields.mts";
import { groupCandidates, groupKey } from "./revision-groups.mts";
import { rankChanges } from "./revision-ranking.mts";
import {
	fitsWidth,
	reading,
	sameGroup,
	selector,
} from "./revision-selector.mts";
import { differences, example } from "./revision-spans.mts";
import { onPages } from "./scope.mts";
import { InputError } from "./tool.mts";

type Candidate = ReturnType<typeof rankChanges>["rows"][number];
function agreement(rows: Candidate[]) {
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

export const revisionCandidates = onPages(
	"revision_candidates",
	"Find short edits to consider between matching Japanese letters. Filter by exact imported text or replacement. Rank by support from other pages. Use target original to check agreement with earlier edits. Set spacing to only or exclude for changes to spacing. Set view to groups to see each suggested change once. Inspect both scans before deciding.",
	{
		group: optional(selector),
		imported: optional(reading),
		replacement: optional(reading),
		view: choice(["matches", "groups"], "matches"),
		spacing: choice(["all", "exclude", "only"], "all"),
		width: integer(1, 4, 2),
		minPages: integer(1, 100000, 2),
		kind: choice(["all", "replacement", "insertion", "deletion"], "all"),
		target: choice(["current", "original", "unreviewed"], "current"),
		evidence: choice(["selection", "same_book"], "selection"),
	},
	(pages, a) => {
		const { rows: ranked, ...summary } = rankChanges(pages, a);
		const selected = a.group;
		const rows = selected
			? ranked.filter((r) =>
					sameGroup(groupKey(r, a.evidence === "same_book"), selected),
				)
			: ranked;
		const source = a.target === "original" ? "original" : "current";
		const matched = source === "original" ? agreement(rows) : null;
		const end = a.skip + a.take;
		const citeMatch = (row: Candidate) => {
			const {
				page,
				text,
				start,
				end: stop,
				sample,
				count,
				pages,
				left,
				right,
				output,
				competing,
			} = row;
			return {
				left,
				right,
				output,
				count,
				pages,
				competing,
				target: { ...excerpt({ ...page, text }, start, stop, 30), source },
				sample: example(sample),
				sameEdit: matched?.has(row) ?? null,
			};
		};
		const groups =
			a.view === "groups"
				? groupCandidates(rows, a.evidence === "same_book", matched)
				: null;
		const items = groups
			? groups.slice(a.skip, end).map(({ first, pages, ...group }) => ({
					...group,
					pages: pages.size,
					first: citeMatch(first),
				}))
			: rows.slice(a.skip, end).map(citeMatch);
		return {
			view: a.view,
			...(a.imported === undefined ? {} : { imported: a.imported }),
			...(a.replacement === undefined ? {} : { replacement: a.replacement }),
			...(groups ? { groups: groups.length } : {}),
			spacing: a.spacing,
			target: a.target,
			evidence: a.evidence,
			width: a.width,
			kind: a.kind,
			minPages: a.minPages,
			...summary,
			pages: new Set(rows.map((row) => row.page)).size,
			total: rows.length,
			sameEdit: matched?.size ?? null,
			items,
			next: end < (groups ?? rows).length ? end : null,
		};
	},
	({ group, view, width, evidence, books, imported, replacement }) => {
		if (
			group &&
			(view === "groups" ||
				(imported !== undefined && group.input !== imported) ||
				(replacement !== undefined && group.output !== replacement) ||
				!!group.book !== (evidence === "same_book") ||
				(group.book && books && !books.includes(group.book)) ||
				!fitsWidth(group, width))
		)
			throw new InputError();
	},
);
