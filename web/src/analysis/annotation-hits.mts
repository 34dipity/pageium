import { annotations, noteKind, termKey } from "./annotation-text.mts";
import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice, type Field, optional } from "./fields.mts";
import { type ReadingSource, readings } from "./reading-forms.mts";
import { onPages } from "./scope.mts";
import { type Args, InputError } from "./tool.mts";

function filter(
	description: string,
	parse: (v: string) => string | undefined,
): Field<string> {
	return {
		schema: { type: "string", minLength: 1, maxLength: 24, description },
		accepts: (v): v is string =>
			typeof v === "string" && v.length <= 48 && !!parse(v),
	};
}
export const annotationFields = {
	term: optional(filter("A run of kanji or katakana.", termKey)),
	annotation: optional(
		filter("A Latin or kana note without parentheses. Case matters.", noteKind),
	),
	kind: choice(["all", "latin", "kana"], "all"),
	layout: choice(["line", "joined"], "line"),
	source: choice(["current", "original"], "current"),
};
type Options = Args<typeof annotationFields>;
export function checkAnnotation({ kind, annotation }: Options) {
	if (annotation && kind !== "all" && noteKind(annotation) !== kind)
		throw new InputError();
}
export function* printedPairs(selection: Page[], a: Options) {
	for (const page of readings(selection, a.source)) {
		for (const at of annotations(page.text, a.layout)) {
			if (a.kind === "all" || a.kind === at.kind) yield { page, at };
		}
	}
}
export type Pair =
	ReturnType<typeof printedPairs> extends Generator<infer V> ? V : never;
export function matching(a: Options) {
	const term = a.term?.normalize("NFKC"),
		annotation = a.annotation?.normalize("NFKC");
	return ({ at }: Pair) =>
		(!term || term === at.term) &&
		(!annotation || annotation === at.annotation);
}
export function example({ page, at }: Pair, source: ReadingSource) {
	return {
		...excerpt(page, at.start, at.end),
		...at,
		noteEnd: at.end - 1,
		source: page.original === undefined ? "current" : source,
	};
}
export const annotationHits = onPages(
	"annotation_hits",
	"Trace a Japanese term and a Latin or kana note in parentheses. Set layout to joined for a break within or after the term. Check each cited pair in the scan.",
	annotationFields,
	(selection, a) => {
		const match = matching(a);
		let total = 0,
			pages = 0,
			last: Page | undefined;
		const items = [];
		for (const pair of printedPairs(selection, a)) {
			if (!match(pair)) continue;
			if (pair.page !== last) pages++;
			last = pair.page;
			if (total++ >= a.skip && items.length < a.take)
				items.push(example(pair, a.source));
		}
		const end = a.skip + a.take;
		return {
			source: a.source,
			layout: a.layout,
			total,
			pages,
			next: end < total ? end : null,
			items,
		};
	},
	checkAnnotation,
);
