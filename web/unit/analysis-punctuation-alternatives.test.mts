import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("distinguishes punctuation in the counts for each reading", async () => {
	const pages = [
		"本一、本文一。文一。本、",
		"本、文。本、文二。",
		"本\n一、本は、文一。",
		"本\u2028一。本は、文。",
		"山一海 山の海",
	];
	const source = {
		base: "x/",
		books: async () => [{ id: "1".repeat(64), title: "test", folder: "" }],
		text: async () => ({ pages }),
	};
	const base = {
		reading: "一",
		width: 1,
		gap: 1,
		minPages: 1,
		layout: "all",
		boundary: "punctuation",
	};
	const run = async (args: object) => {
		const result = await execute(
			"reading_alternatives",
			args,
			source,
			new AbortController().signal,
		);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	};
	const result = await run(base);
	assert.deepEqual(
		[result.occurrences, result.pages, result.contexts, result.total],
		[6, 3, 3, 4],
	);
	assert.deepEqual(
		result.items.map((row: (typeof result.items)[0]) => [
			row.left,
			row.right,
			row.observed.count,
			row.observed.pages,
			row.alternative.form,
			row.alternative.count,
			row.alternative.pages,
		]),
		[
			["文", "。", 3, 2, "", 2, 2],
			["本", "、", 2, 2, "", 2, 1],
			["文", "。", 3, 2, "二", 1, 1],
			["本", "、", 2, 2, "は", 1, 1],
		],
	);
	const alternate = await run({ ...base, evidence: "all", gap: 0, take: 1 });
	assert.equal(alternate.items[0].alternative.count, 3);
	assert.equal(alternate.next, 1);
	const one = await run({ ...base, layout: "wrapped", take: 1 });
	assert.equal(one.occurrences, 2);
	assert.equal(one.items[0].observed.sample.page, 3);
	const defaults = {
		reading: "一",
		width: 1,
		gap: 1,
		evidence: "all",
		minPages: 1,
	};
	const original = await run(defaults);
	assert.equal(original.occurrences, 1);
	assert.deepEqual(await run({ ...defaults, boundary: "letters" }), original);
	for (const boundary of ["both", false, "", null, []]) {
		const rejected = await execute(
			"reading_alternatives",
			{ ...base, boundary },
			{ ...source, books: async () => assert.fail("unexpected read") },
			new AbortController().signal,
		);
		assert(!rejected.ok);
		assert.match(rejected.text, /arguments/);
	}
});
