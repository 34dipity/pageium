import assert from "node:assert/strict";
import { test } from "node:test";

test("shows forms covering a page offset and keeps imported text separate", async () => {
	const api = await import("../src/analysis/tag-page.mts").catch(() => null);
	assert(api);
	const { tagPage } = api;
	const page = {
		url: "u",
		book: "a",
		page: 1,
		text: "海を渡った。貝",
		original: "秋の海。",
	};
	const hit = tagPage(page, "current", 2, 0, 2);
	assert.equal(hit.items[0]?.lemma, "渡る");
	assert.equal(hit.items[0]?.start, 2);
	assert.equal(hit.next, 2);
	assert.equal(hit.total, 4);
	assert.equal(hit.source, "current");
	assert.equal(tagPage(page, "current", 3, 2, 3).items[0]?.surface, "。");
	const older = tagPage(page, "original", 0, 0, 2);
	assert.equal(older.items[0]?.surface, "秋");
	assert.equal(older.url, "u");
	assert.throws(() => tagPage(page, "current", 99, 0, 1));
	assert.throws(() =>
		tagPage({ ...page, original: undefined }, "original", 0, 0, 1),
	);
});
