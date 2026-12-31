import assert from "node:assert/strict";
import { test } from "node:test";

test("cites each reading and counts dates after filtering the printed components", async () => {
	const api = await import("../src/analysis/date-mentions.mts").catch(
		() => null,
	);
	assert(api);
	const p = {
		book: "b",
		url: "x",
		page: 1,
		text: "明治元年一月一日　昭11・1・24",
		original: "昭和0年13月35日",
		record: "r",
	};
	const pages = [
		p,
		{
			book: "b",
			url: "y",
			page: 2,
			text: "２０２４年２月３１日 2000年 2022-11-0",
		},
	];
	const opts = {
		source: "original",
		take: 1,
		skip: 0,
		format: "all",
		range: "all",
	} as const;
	const run = api.dateMentions;
	const a = run(pages, opts);
	assert.deepEqual([a.total, a.pages, a.next, a.outOfRange], [4, 2, 1, 2]);
	assert.deepEqual(a.items[0]?.outside, ["year", "month", "day"]);
	assert.equal(a.items[0]?.source, "original");
	assert.equal(a.items[0]?.match, p.original);
	const b = run(pages, { ...opts, era: "unmarked", range: "in_range" });
	assert.equal(b.total, 2);
	assert.equal(b.items[0]?.source, "current");
	assert.equal(b.items[0]?.day, 31);
	const c = run(pages, { ...opts, skip: 1, range: "out_of_range" });
	assert.equal(c.next, null);
	assert.deepEqual(c.items[0]?.outside, ["day"]);
	const current = {
		...opts,
		source: "current",
		era: "昭和",
		year: 11,
		month: 1,
		day: 24,
	} as const;
	assert.equal(run(pages, current).items[0]?.match, "昭11・1・24");
	for (const fields of [
		{ year: 1 },
		{ month: 2 },
		{ day: 1 },
		{ era: "大正" },
		{ format: "marked" },
	] as const)
		assert.equal(run(pages, { ...current, ...fields }).total, 0);
});
