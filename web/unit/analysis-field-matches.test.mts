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

test("counts distinct forms without merging repeated occurrences", async () => {
	const { matchFields: match } = await import(
		"../src/analysis/field-matches.mts"
	);
	function read(
		view: "all" | "single" | "multiple" | "unmatched" = "all",
		skip = 0,
		take = 20,
		evidence: "other_pages" | "all" = "other_pages",
	) {
		return match(targets.fields, refs.fields, { view, skip, take, evidence });
	}
	const all = read();
	assert.deepEqual(all.counts, { single: 1, multiple: 3, unmatched: 2 });
	assert.equal(all.total, 10);
	assert.equal(all.next, null);
	assert.deepEqual(
		all.items.map((r) => [
			r.target.line,
			r.match?.line,
			r.occurrences,
			r.forms,
		]),
		[
			[1, 1, 3, 2],
			[1, 2, 3, 2],
			[1, 3, 3, 2],
			[2, 4, 2, 1],
			[2, 5, 2, 1],
			[3, undefined, 0, 0],
			[4, 6, 1, 1],
			[5, 4, 2, 1],
			[5, 5, 2, 1],
			[6, undefined, 0, 0],
		],
	);
	assert(all.items.every((r) => r.match === null || r.match.page === 2));
	assert.deepEqual(read("single").items, [all.items[6]]);
	assert.deepEqual(read("unmatched").items, [all.items[5], all.items[9]]);
	assert.equal(read("multiple").total, 7);
	assert.equal(read("multiple", 6, 1).next, null);
	assert.equal(read("all", 0, 20, "all").items[0]?.match?.page, 1);
	assert.deepEqual(read("all", 0, 20, "all").counts, {
		single: 2,
		multiple: 3,
		unmatched: 1,
	});
	for (let i = 0; i <= all.total; i++) {
		const r = read("all", i, 2);
		assert.deepEqual(r.items, all.items.slice(i, i + 2));
		assert.equal(r.next, i + 2 < all.total ? i + 2 : null);
		assert.deepEqual(r.counts, all.counts);
		assert.equal(r.total, all.total);
	}
});
