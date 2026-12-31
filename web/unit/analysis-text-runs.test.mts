import assert from "node:assert/strict";
import { test } from "node:test";

test("long runs retain both edges and the first longest citation", async () => {
	const api = await import("../src/analysis/text-runs.mts").catch(() => null);
	assert(api);
	const pages = [
		{
			book: "a",
			page: 1,
			url: "u",
			text: "42",
			original: `𠮷${"・".repeat(535)}3\n...`,
		},
		{ book: "b", page: 1, url: "x", record: "r", text: "0".repeat(536) },
	];
	const opts = {
		source: "original",
		min: 3,
		kind: "mixed",
		skip: 2,
		take: 1,
	} as const;
	const r = api.textRuns(pages, opts);
	assert.deepEqual(
		[r.total, r.pages, r.books, r.characters, r.next],
		[3, 2, 2, 1075, null],
	);
	assert.equal(r.items[0]?.source, "current");
	assert.equal(r.items[0]?.record, "r");
	const q = r.longest;
	assert(q);
	assert.equal(q.source, "original");
	assert.deepEqual([q.start, q.end, q.length], [2, 538, 536]);
	assert.equal(q.before, "𠮷");
	assert.equal(q.match, null);
	assert.equal(q.first, "・".repeat(24));
	assert.equal(q.last, `${"・".repeat(23)}3`);
	assert.equal(api.textRuns(pages, { ...opts, skip: 0 }).next, 1);
	assert.equal(api.textRuns(pages, { ...opts, source: "current" }).total, 1);
	assert.equal(api.textRuns([], opts).longest, null);
});

test("spaces with combining marks still separate repeated characters", async () => {
	const { textRuns } = await import("../src/analysis/text-runs.mts");
	const joined = " \u0300".repeat(10);
	const visible = `。${"\u0301".repeat(25)}`.repeat(24);
	const data = {
		page: 1,
		book: "a",
		url: "u",
		text: `${joined}\r\n${visible}`,
		original: "",
	};
	const args = {
		source: "current",
		kind: "repeated",
		min: 2,
		take: 8,
		skip: 0,
	} as const;
	const r = textRuns([data], args);
	assert.equal(r.total, 1);
	assert.equal(r.longest?.start, joined.length + 2);
	assert.equal(r.longest?.first, "");
	assert.equal(r.longest?.last, "");
	assert.equal(r.longest?.match, null);
	assert.equal(textRuns([data], { ...args, source: "original" }).total, 0);
});
