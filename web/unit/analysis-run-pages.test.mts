import assert from "node:assert/strict";
import { test } from "node:test";

test("page rankings compare whole readings and keep ties in reading order", async () => {
	const api = await import("../src/analysis/run-pages.mts").catch(() => null);
	assert(api);
	const data = [
		{
			book: "b",
			page: 1,
			url: "b1",
			text: "",
			original: "000x111   ",
			record: "r",
		},
		{ book: "b", page: 2, url: "b2", text: "か\u3099か\u3099か\u3099\r\n𠮷" },
		{ book: "a", page: 1, url: "a1", text: "・・・・" },
		{ book: "a", page: 2, url: "a2", text: "00000000", original: "" },
	];
	const args = {
		source: "original",
		kind: "repeated",
		min: 3,
		skip: 0,
		take: 2,
	} as const;
	const list = api.runPages(data, args);
	assert.deepEqual(
		[list.total, list.pages, list.books, list.characters, list.next],
		[4, 3, 2, 13, 2],
	);
	const [a, b] = list.items;
	assert(a && b);
	assert.equal(list.longest?.url, "a1");
	assert.deepEqual(
		[a.longest.url, a.density, a.longest.source],
		["a1", 1, "current"],
	);
	assert.deepEqual(
		[b.runs, b.characters, b.pageCharacters, b.density],
		[2, 6, 10, 0.6],
	);
	assert.equal(b.longest.match, "000");
	assert.equal(b.longest.record, "r");
	assert.equal(b.longest.source, "original");
});
