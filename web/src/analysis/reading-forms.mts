import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { choice, type Field } from "./fields.mts";
import { readingBoundary } from "./reading-boundaries.mts";
import type { Span } from "./reading-contexts.mts";

import { readingLayout } from "./reading-layout.mts";

const literal = /^[^\s\p{Cc}\p{Cs}\p{Cf}]{1,8}$/u;
const reading: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: 8,
		pattern: literal.source,
	},
	accepts: (value): value is string =>
		typeof value === "string" && value.length <= 16 && literal.test(value),
};

export const comparison = {
	layout: readingLayout,
	boundary: readingBoundary,
	reading,
	evidence: choice(["other_pages", "all"], "other_pages"),
	source: choice(["current", "original"], "current"),
};
export type ReadingSource = "current" | "original";
export function readings(selection: Page[], source: ReadingSource) {
	return source === "current"
		? selection
		: selection.map((p) =>
				p.original === undefined ? p : { ...p, text: p.original },
			);
}
export function citedReading(page: Page, at: Span, source: ReadingSource) {
	return {
		...excerpt(page, at.start, at.end),
		from: at.from,
		to: at.to,
		source: page.original === undefined ? "current" : source,
	};
}
