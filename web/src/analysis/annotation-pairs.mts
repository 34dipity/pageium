import {
	annotationFields,
	checkAnnotation,
	example,
	matching,
	type Pair,
	printedPairs,
} from "./annotation-hits.mts";
import type { Page } from "./corpus.mts";
import { choice } from "./fields.mts";
import { AnalysisError } from "./problems.mts";
import { onPages } from "./scope.mts";

interface Group {
	first: Pair;
	last: Page;
	count: number;
	pages: number;
	books: number;
}

export const annotationPairs = onPages(
	"annotation_pairs",
	"Count terms and their printed notes. Set vary to term for a note shared by several terms or annotation for several notes beside a term. Counts include variants before term and annotation filters. Check annotation_hits for context.",
	{
		...annotationFields,
		vary: choice(["all", "term", "annotation", "either"], "all"),
	},
	(selection, a) => {
		const match = matching(a);
		const groups = new Map<string, Group>();
		const termsByNote = new Map<string, number>(),
			notesByTerm = new Map<string, number>();
		for (const pair of printedPairs(selection, a)) {
			const {
				at: { term, annotation },
				page,
			} = pair;
			const key = JSON.stringify([term, annotation]);
			const group = groups.get(key);
			if (group) {
				group.count++;
				if (group.last !== page) group.pages++;
				if (group.last.book !== page.book) group.books++;
				group.last = page;
			} else {
				if (groups.size >= 50000) throw new AnalysisError("scope");
				groups.set(key, {
					first: pair,
					last: page,
					count: 1,
					pages: 1,
					books: 1,
				});
				termsByNote.set(annotation, (termsByNote.get(annotation) ?? 0) + 1);
				notesByTerm.set(term, (notesByTerm.get(term) ?? 0) + 1);
			}
		}
		const rows = [];
		let occurrences = 0;
		for (const { first, count, pages, books } of groups.values()) {
			if (!match(first)) continue;
			const { term, annotation, kind } = first.at;
			const terms = termsByNote.get(annotation) ?? 0,
				annotations = notesByTerm.get(term) ?? 0;
			if (
				(a.vary === "term" && terms < 2) ||
				(a.vary === "annotation" && annotations < 2) ||
				(a.vary === "either" && terms < 2 && annotations < 2)
			)
				continue;
			rows.push({
				term,
				annotation,
				kind,
				terms,
				annotations,
				count,
				pages,
				books,
				first,
			});
			occurrences += count;
		}
		rows.sort((a, b) => b.count - a.count || b.pages - a.pages);
		const end = a.skip + a.take;
		return {
			source: a.source,
			layout: a.layout,
			total: rows.length,
			occurrences,
			next: end < rows.length ? end : null,
			items: rows.slice(a.skip, end).map(({ first, ...row }) => ({
				...row,
				sample: example(first, a.source),
			})),
		};
	},
	checkAnnotation,
);
