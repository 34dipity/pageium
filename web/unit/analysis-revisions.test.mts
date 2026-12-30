import assert from "node:assert/strict";
import { test } from "node:test";

test("shows the first change on each reviewed page without splitting characters", async () => {
	const api = await import("../src/analysis/revisions.mts").catch(() => null);
	assert(api);
	const pages = [
		{ book: "a", page: 1, url: "u", text: "新" },
		{
			book: "b",
			page: 1,
			url: "v",
			record: "r",
			text: "𠮷は\u3099",
			original: "𠮷は",
		},
		{ book: "c", page: 2, url: "w", text: "は", original: "" },
		{ book: "d", page: 1, url: "z", text: "ABC", original: "ABC" },
	];
	const result = api.revisions(pages, 0, 1);
	assert.equal(result.total, 2);
	assert.equal(result.next, 1);
	assert.equal(result.items[0]?.start, 2);
	assert.equal(result.items[0]?.original, "は");
	assert.equal(result.items[0]?.current, "は\u3099");
	assert.equal(result.items[0]?.record, "r");
	assert.equal(result.items[0]?.originalLength, 3);
	assert.equal(result.items[0]?.currentLength, 4);
	const added = api.revisions(pages, 1, 2);
	assert.equal(added.items[0]?.start, 0);
	assert.equal(added.items[0]?.original, "");
	assert.equal(added.next, null);
});
