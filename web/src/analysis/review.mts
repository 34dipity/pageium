import { dateMentions } from "./date-mentions.mts";
import { digitContexts, digitHits } from "./digit-contexts.mts";
import { choice, type Field, integer, optional, query } from "./fields.mts";
import { markContexts } from "./mark-contexts.mts";
import { letter, mark } from "./mark-fields.mts";
import { markHits } from "./mark-hits.mts";
import { eras } from "./printed-dates.mts";
import { quality } from "./quality.mts";
import { qualityHits } from "./quality-hits.mts";
import { quotationSpans } from "./quotation-spans.mts";
import { quoteChanges } from "./quote-changes.mts";
import { readingLayout } from "./reading-layout.mts";
import { repetitions } from "./repetitions.mts";
import { revisionPatterns } from "./revision-patterns.mts";
import { revisionSpans } from "./revision-spans.mts";
import { revisions } from "./revisions.mts";
import { runPages } from "./run-pages.mts";
import { onPages } from "./scope.mts";
import { textRuns } from "./text-runs.mts";
import { InputError } from "./tool.mts";

const kind = choice([
	"empty",
	"doubled",
	"bracket",
	"number",
	"unreadable",
	"lookalike",
	"control",
	"direction",
]);
export const issues = onPages(
	"quality",
	"Inspect possible text recognition issues. Counts cover all kinds. The optional kind filters example pages. Verify against scans.",
	{ kind: optional(kind) },
	(pages, a) => quality(pages, a.kind, a.skip, a.take),
);
export const eachIssue = onPages(
	"quality_hits",
	"Trace every occurrence of one quality warning on current pages. Use joined for warnings that depend on joining lines and independent for the rest. For lookalikes, choose spacedStart or unspacedStart for the first character after indentation with or without a following space or tab, or inline for the rest. Mismatches cite both bracket positions. Verify the original scan.",
	{
		kind,
		layout: choice(["all", "independent", "joined"], "all"),
		position: choice(["all", "spacedStart", "unspacedStart", "inline"], "all"),
	},
	(pages, a) =>
		qualityHits(pages, a.kind, a.skip, a.take, a.layout, a.position),
	({ position, kind }) => {
		if (position !== "all" && kind !== "lookalike") throw new InputError();
	},
);
export const changes = onPages(
	"revisions",
	"Inspect the first difference between the original and current text of each reviewed page.",
	{},
	(pages, a) => revisions(pages, a.skip, a.take),
);
export const repeated = onPages(
	"repetitions",
	"Find repeated lines or sentences with at least length normalized characters on at least min distinct pages.",
	{
		unit: choice(["line", "sentence"], "sentence"),
		length: integer(2, 10000, 12),
		min: integer(2, 100000, 2),
	},
	(pages, a) => repetitions(pages, a.unit, a.length, a.min, a.skip, a.take),
);

const literal: Field<string> = {
	schema: { type: "string", maxLength: 32 },
	accepts: (v): v is string =>
		typeof v === "string" &&
		v.length <= 64 &&
		Array.from(v).length <= 32 &&
		!/\p{Cs}/u.test(v),
};
const digits: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: 4,
		pattern: "^[0-9]{1,4}$",
	},
	accepts: (v): v is string => typeof v === "string" && /^[0-9]{1,4}$/u.test(v),
};
export const spans = onPages(
	"revision_spans",
	"Compare all changes on reviewed pages with original and current UTF-16 offsets. Literal filters on either side skip coarse ranges. Use empty strings for insertions or deletions.",
	{ imported: optional(literal), replacement: optional(literal) },
	(pages, a) => revisionSpans(pages, a.skip, a.take, a.imported, a.replacement),
);
export const patterns = onPages(
	"revision_patterns",
	"Group short changes by both readings. Filter by the exact imported text, including an empty string for insertions. Counts exclude coarse and long ranges.",
	{ imported: optional(literal) },
	(pages, a) => revisionPatterns(pages, a.imported, a.skip, a.take),
);
export const digitsInKana = onPages(
	"digit_contexts",
	"Group one to four digits between two hiragana by default. Set neighbors to all for Japanese letters or other to exclude pairs of hiragana. Filter with ASCII digits and either letter. Choose wrapped for one adjacent line break or all for both layouts. Choose hits to cite every match. Verify the scan.",
	{
		digits: optional(digits),
		layout: readingLayout,
		source: choice(["current", "original"], "current"),
		neighbors: choice(["hiragana", "other", "all"], "hiragana"),
		left: optional(letter),
		right: optional(letter),
		view: choice(["groups", "hits"], "groups"),
	},
	(pages, a) =>
		a.view === "hits"
			? digitHits(pages, a)
			: digitContexts(pages, a.digits, a.skip, a.take, a.layout, a),
);

const neighbors = {
	mark,
	left: optional(letter),
	right: optional(letter),
	script: choice(["japanese", "kana"], "japanese"),
};
export const compareMarks = onPages(
	"mark_contexts",
	"Compare one to four literal punctuation marks, digits or math symbols between Japanese letters with the same letters side by side. Check the scan before drawing conclusions.",
	{ ...neighbors, min: integer(1, 32000000, 1) },
	(pages, a) => markContexts(pages, a),
);
export const locateMarks = onPages(
	"mark_hits",
	"Find a literal mark between Japanese letters. Use left and right from mark_contexts. Offsets cover the mark and from and to include both neighbors.",
	neighbors,
	(pages, a) => markHits(pages, a),
);

export const traceQuotations = onPages(
	"quotation_spans",
	"Trace Japanese quotation marks across consecutive pages. Select original to use imported text on reviewed pages. Set minPages to count both endpoint pages in a long span. Treat unpaired marks as observations.",
	{
		source: choice(["current", "original"], "current"),
		minPages: integer(1, 100000, 1),
		kind: choice(
			["all", "paired", "crossing", "open", "close", "mismatch"],
			"all",
		),
	},
	(pages, a) => quotationSpans(pages, a),
);
export const changedQuotations = onPages(
	"quote_changes",
	"Compare edits involving Japanese quotation marks. Adjacent moves include the exchanged text. Coarse ranges require inspection.",
	{},
	(pages, a) => quoteChanges(pages, a.skip, a.take),
);

const characters: Field<string> = {
	schema: {
		...query.schema,
		pattern: "^[^\\s\\u0000-\\u001f\\u007f-\\u009f]+$",
	},
	accepts: (v): v is string => query.accepts(v) && !/[\s\p{Cc}]/u.test(v),
};
export const traceRuns = onPages(
	"text_runs",
	"Find runs on a line. Mixed runs combine digits and marks. Repeated runs use one character. Supply characters to choose exact grapheme clusters and min to set the minimum length. Choose pages for one longest citation per page, ranked by density, matched characters or run count. Choose layout leader for dotted runs between a label and printed numbers on the same line or other for the remaining runs. Check the scan.",
	{
		kind: choice(["mixed", "repeated"], "mixed"),
		source: choice(["current", "original"], "current"),
		characters: optional(characters),
		layout: choice(["all", "leader", "other"], "all"),
		view: choice(["runs", "pages"], "runs"),
		order: optional(choice(["density", "characters", "runs"])),
		min: integer(2, 32000000, 12),
	},
	(pages, a) =>
		a.view === "pages" ? runPages(pages, a, a.order) : textRuns(pages, a),
	({ view, order }) => {
		if (view !== "pages" && order !== undefined) throw new InputError();
	},
);

export const dates = onPages(
	"date_mentions",
	"Find Japanese dates and compact dates. Filter the printed components. Marked dates use 年. Filter an era year with year and a year printed without an era with unmarkedYear. Fiscal matches 年度. Use wrapped to find dates containing one line break. Check unusual numbers against the scan. Ranges do not validate a calendar. Choose original for imported readings on reviewed pages.",
	{
		source: choice(["current", "original"], "current"),
		era: optional(choice([...eras, "unmarked"])),
		year: optional(integer(0, 9999)),
		unmarkedYear: optional(integer(0, 9999)),
		line: choice(["single", "wrapped"], "single"),
		precision: choice(["all", "year", "month", "day", "fiscal"], "all"),
		month: optional(integer(0, 9999)),
		day: optional(integer(0, 9999)),
		format: choice(["all", "marked", "compact"], "all"),
		range: choice(["all", "in_range", "out_of_range"], "all"),
	},
	(pages, a) => dateMentions(pages, a),
);
