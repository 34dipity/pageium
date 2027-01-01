import assert from "node:assert/strict";
import { test } from "node:test";
import * as api from "../src/analysis/digit-contexts.mts";

test("cites every digit between selected letters without losing widths or leading zeros", () => {
	assert("digitHits" in api);
	const a = {
		book: "b",
		page: 3,
		url: "u",
		text: "島に有る",
		original: "島\n０1有。島01有。島1有。島01島",
	};
	const b = { book: "c", page: 1, url: "v", text: "島01\r\n有。島０1有" };
	const args = {
		skip: 1,
		take: 2,
		digits: "01",
		neighbors: "all",
		left: "島",
		right: "有",
		layout: "all",
		source: "original",
	} as const;
	const hits = api.digitHits([a, b], args);
	assert.deepEqual([hits.total, hits.pages, hits.next], [4, 2, 3]);
	assert.deepEqual(
		hits.items.map(
			({ pattern, book, page, source, match, start, end, from, to }) => [
				pattern,
				book,
				page,
				source,
				match,
				start,
				end,
				from,
				to,
			],
		),
		[
			["島01有", "b", 3, "original", "01", 7, 9, 6, 10],
			["島01有", "c", 1, "current", "01", 1, 3, 0, 6],
		],
	);
	const last = api.digitHits([a, b], { ...args, skip: 3 });
	assert.equal(last.next, null);
	assert.equal(last.items[0]?.match, "０1");
	assert.equal(api.digitHits([a, b], { ...args, skip: 4 }).items.length, 0);
	assert.equal(api.digitHits([a, b], { ...args, source: "current" }).total, 2);
});
