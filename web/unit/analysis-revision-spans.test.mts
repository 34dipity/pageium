import assert from "node:assert/strict";
import { test } from "node:test";

test("cites every changed range with independent offsets and marks coarse pages", async () => {
	const api = await import("../src/analysis/revision-spans.mts").catch(
		() => null,
	);
	assert(api);
	const { revisionSpans } = api;
	const base = {
		book: "b",
		page: 1,
		url: "u",
		record: "record",
		text: "あい、海に着く",
		original: "あ11、海着く",
	};
	const pages = [
		base,
		{ ...base, page: 2, original: "長".repeat(600), text: "海" },
		{ ...base, page: 3, original: undefined },
		{ ...base, page: 4, text: base.original },
	];
	const first = revisionSpans(pages, 0, 1);
	assert.deepEqual(
		[first.total, first.pages, first.coarse, first.next],
		[3, 2, 1, 1],
	);
	const span = first.items[0];
	assert(span);
	assert.deepEqual(
		[span.original.match, span.current.match, span.record],
		["11", "い", "record"],
	);
	const tail = revisionSpans(pages, 1, 4);
	assert.equal(tail.next, null);
	const [insert, large] = tail.items;
	assert(insert && large);
	assert.deepEqual(
		[
			insert.original.start,
			insert.original.end,
			insert.original.match,
			insert.current.start,
			insert.current.match,
		],
		[5, 5, "", 4, "に"],
	);
	assert.equal(insert.current.after, "着く");
	assert(large.coarse);
	assert.equal(large.original.match, null);
	assert.equal(large.original.end, 600);
	assert.equal(large.current.match, "海");
});
