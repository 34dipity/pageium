import type { Page } from "./corpus.mts";
import { type Field, optional } from "./fields.mts";
import { japaneseLetter } from "./mark-fields.mts";
import { clusters } from "./pages.mts";
import { alternatives, aroundReading } from "./reading-contexts.mts";
import { citedReading, comparison, readings } from "./reading-forms.mts";
import { readingLayout } from "./reading-layout.mts";
import { onPages } from "./scope.mts";
import { type Args, InputError } from "./tool.mts";

function lengthOf(value: string) {
	return Array.from(clusters.segment(value)).length;
}
function letters(min: number): Field<string> {
	return {
		schema: {
			type: "string",
			minLength: min,
			maxLength: 8,
			description: "Use up to four Japanese letters.",
		},
		accepts: (s): s is string =>
			typeof s === "string" &&
			s.length >= min &&
			s.length <= 16 &&
			lengthOf(s) <= 4 &&
			Array.from(clusters.segment(s)).every((p) => japaneseLetter(p.segment)),
	};
}
const fields = {
	...comparison,
	layout: readingLayout,
	left: letters(1),
	right: letters(1),
	alternative: optional(letters(0)),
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
		for (const hit of aroundReading(page.text, a.reading, width, a.layout)) {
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
	"Trace one context from reading_alternatives with the same layout. Supply left, reading and right for the literal. Set alternative to a form, including an empty string, to inspect its examples.",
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
		if (
			lengthOf(a.left) !== lengthOf(a.right) ||
			a.alternative?.normalize("NFC") === a.reading.normalize("NFC")
		)
			throw new InputError();
	},
);
