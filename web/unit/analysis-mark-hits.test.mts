import assert from "node:assert/strict";
import { test } from "node:test";

test("follows a mark and its neighbors to every printed occurrence", async () => {
	const api = await import("../src/analysis/mark-hits.mts").catch(() => null);
	assert(api);
	const page = {
		book: "b",
		page: 1,
		url: "p",
		text: "㍍て」い。て」い。と」い。てい。",
		record: "source",
	};
	const pages = [
		page,
		{ ...page, page: 2, text: "て」い" },
		{ ...page, page: 3, text: "て」" },
		{ ...page, page: 4, text: "い" },
	];
	const a = { mark: "」", left: "て", right: "い", skip: 1, take: 1 };
	const r = api.markHits(pages, a);
	assert.deepEqual([r.total, r.pages, r.next], [3, 2, 2]);
	const hit = r.items[0];
	assert(hit);
	assert.equal(hit.start, page.text.lastIndexOf("て」") + 1);
	assert.equal(hit.match, "」");
	assert.equal(page.text.slice(hit.from, hit.to), "て」い");
	assert.equal(hit.record, "source");
	const last = api.markHits(pages, { ...a, skip: 2 });
	assert.equal(last.next, null);
	assert.equal(last.items[0]?.page, 2);
	assert.equal(api.markHits(pages, { ...a, mark: "0" }).total, 0);
	assert.equal(api.markHits(pages, { ...a, left: undefined }).total, 4);
});
