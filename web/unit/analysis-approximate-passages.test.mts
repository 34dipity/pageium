import assert from "node:assert/strict";
import test from "node:test";

test("ranks a single passage per page and cites the selected reading", async () => {
	const api = await import("../src/analysis/approximate-passages.mts").catch(
		() => null,
	);
	assert(api);
	const pages = [
		"川辺の道の畑",
		"原文 川辺の村の春",
		"川辺の村の秋　川辺の村の春",
		"川辺の村の夏",
		"山",
	].map((text, i) => ({
		book: "a",
		page: i + 1,
		url: "link",
		text,
		original: i === 1 ? "先に川辺の村\nの夏" : undefined,
		record: i === 1 ? "record" : undefined,
	}));
	const a = {
		query: "川辺の村の春",
		source: "current" as const,
		edits: 2,
		skip: 0,
		take: 2,
	};
	const current = api.approximatePassages(pages, a);
	assert.equal(current.total, 4);
	assert.equal(current.exact, 2);
	assert.equal(current.next, 2);
	assert.deepEqual(
		current.hits.map((h) => [h.page, h.start, h.edits]),
		[
			[2, 3, 0],
			[3, 7, 0],
		],
	);
	const tail = api.approximatePassages(pages, { ...a, skip: 2 });
	assert.equal(tail.next, null);
	assert.deepEqual(
		tail.hits.map((h) => [h.page, h.edits]),
		[
			[4, 1],
			[1, 2],
		],
	);
	const reading = api.approximatePassages(pages, {
		...a,
		source: "original",
		take: 4,
	});
	assert.equal(reading.exact, 1);
	assert.deepEqual(
		reading.hits.map((h) => h.page),
		[3, 2, 4, 1],
	);
	assert.equal(reading.hits[0]?.source, "current");
	assert.deepEqual(reading.hits[1], {
		book: "a",
		page: 2,
		record: "record",
		url: "link",
		source: "original",
		reviewed: true,
		start: 2,
		end: 9,
		before: "先に",
		match: "川辺の村\nの夏",
		after: "",
		edits: 1,
	});
});
