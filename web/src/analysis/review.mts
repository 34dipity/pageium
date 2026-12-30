import { choice, integer, optional } from "./fields.mts";
import { quality } from "./quality.mts";
import { repetitions } from "./repetitions.mts";
import { revisions } from "./revisions.mts";
import { onPages } from "./scope.mts";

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
