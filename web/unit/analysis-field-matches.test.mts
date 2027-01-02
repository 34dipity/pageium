import assert from "node:assert/strict";
import test from "node:test";
import { prepareFields } from "../src/analysis/partial-fields.mts";

const rows = (raw: string[], page: number) =>
	raw.map((text, i) => ({
		page,
		line: i + 1,
		column: 1,
		start: 0,
		end: text.length,
		text,
		issue: null,
	}));
const targets = prepareFields(
	rows(["□港", "□島", "□山", "□川", "□島", "北□沖"], 1),
	"target",
	"keep",
);
const refs = prepareFields(
	[
		...rows(["西港", "西山"], 1),
		...rows(
			["西港", "西港", "東港", "南島", "南島", "西川", "北 沖", "北\t沖"],
			2,
		),
		...rows(["北　沖", "□島", "北南沖東", "東"], 3),
	],
	"reference",
	"keep",
);

test("counts repeated rows and independent spellings across pages", async () => {
	const api = await import("../src/analysis/field-matches.mts").catch(
		() => null,
	);
	assert(api);
	const result = api.matchFields(targets.fields, refs.fields, {
		view: "all",
		evidence: "other_pages",
		skip: 2,
		take: 2,
	});
	assert.deepEqual(result.counts, { single: 1, multiple: 3, unmatched: 2 });
	assert.equal(result.total, 10);
	assert.equal(result.next, 4);
	assert.deepEqual(
		result.items.map((r) => [r.match?.text, r.occurrences, r.forms]),
		[
			["東港", 3, 2],
			["南島", 2, 1],
		],
	);
});
