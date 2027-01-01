import type { Page } from "./corpus.mts";
import { type Field, optional } from "./fields.mts";
import { japaneseLetter } from "./mark-fields.mts";
import { clusters } from "./pages.mts";
import { matchesBoundary } from "./reading-boundaries.mts";
import { alternatives, aroundReading } from "./reading-contexts.mts";
import { citedReading, comparison, readings } from "./reading-forms.mts";
import { onPages } from "./scope.mts";
import { type Args, InputError } from "./tool.mts";

function lengthOf(value: string) {
	return Array.from(clusters.segment(value)).length;
}
const side: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: 8,
		description: "Use the complete context on one side of the reading.",
	},
	accepts: (s): s is string =>
		typeof s === "string" &&
		s.length > 0 &&
		s.length <= 16 &&
		Array.from(s).length <= 8,
};
const alternative: Field<string> = {
	schema: {
		type: "string",
		maxLength: 8,
		description: "Use up to four Japanese letters or an empty string.",
	},
	accepts: (s): s is string =>
		typeof s === "string" &&
		s.length <= 16 &&
		lengthOf(s) <= 4 &&
		Array.from(clusters.segment(s)).every((p) => japaneseLetter(p.segment)),
};
const fields = {
	...comparison,
	left: side,
	right: side,
	alternative: optional(alternative),
};
function* examples(pages: Page[], a: Args<typeof fields>) {
	const left = a.left.normalize("NFC"),
		right = a.right.normalize("NFC"),
		width = lengthOf(a.left);
	const form = a.alternative?.normalize("NFC");
	const observed = left + a.reading.normalize("NFC") + right;
	let found = false;
	for (const page of pages) {
		if (
			!page.text.includes(a.reading) ||
			(a.layout === "inline" && !page.text.normalize("NFC").includes(observed))
		)
			continue;
		for (const hit of aroundReading(
			page.text,
			a.reading,
			width,
			a.layout,
			undefined,
			a.boundary,
		)) {
			if (left !== hit.left || right !== hit.right) continue;
			if (form === undefined) yield { page, at: hit.at };
			else {
				found = true;
				break;
			}
		}
		if (found) break;
	}
	if (!found || form === undefined) return;
	const phrase = left + form + right;
	const pairs = new Map([[left, new Map([[right, true]])]]);
	for (const hit of alternatives(
		pages.filter((p) => p.text.normalize("NFC").includes(phrase)),
		{ ...a, width, gap: lengthOf(form) },
		pairs,
	)) {
		if (hit.form === form) yield hit;
	}
}

export const readingExamples = onPages(
	"reading_examples",
	"Trace one context from reading_alternatives with the same boundary and layout. Supply left, reading and right for the literal. Set alternative to a form, including an empty string, to inspect its examples.",
	fields,
	(selection, a) => {
		const items = [];
		let total = 0,
			pages = 0,
			last: Page | undefined;
		for (const { page, at } of examples(readings(selection, a.source), a)) {
			if (page !== last) pages++;
			last = page;
			if (total++ >= a.skip && items.length < a.take)
				items.push(citedReading(page, at, a.source));
		}
		const end = a.skip + a.take;
		return {
			source: a.source,
			evidence: a.evidence,
			total,
			pages,
			next: end < total ? end : null,
			items,
		};
	},
	(a) => {
		const left = Array.from(
			clusters.segment(a.left),
			(p) => p.segment,
		).reverse();
		const right = Array.from(clusters.segment(a.right), (p) => p.segment);
		if (
			left.length > 4 ||
			left.length !== right.length ||
			left.some(
				(part, i) =>
					!matchesBoundary(
						part,
						right[i] ?? "",
						i === 0 ? a.boundary : "letters",
					),
			) ||
			a.alternative?.normalize("NFC") === a.reading.normalize("NFC")
		)
			throw new InputError();
	},
);
