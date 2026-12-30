import assert from "node:assert/strict";
import { test } from "node:test";

test("compares a cited page by distinct overlapping terms and excludes itself", async () => {
	const api = await import("../src/analysis/similar.mts").catch(() => null);
	assert(api);
	const pages = [
		"海辺の道 北",
		"海辺の道 海辺の道",
		"海辺を歩く",
		"森",
		"",
	].map((text, i) => ({ text, page: 1, book: String(i), url: "u" }));
	const first = api.similar(pages, { book: "0", page: 1 }, 2, 1, 0, 1);
	assert.equal(first.documents, 3);
	assert.equal(first.total, 2);
	assert.equal(first.next, 1);
	assert.equal(first.hits[0]?.book, "1");
	assert.equal(first.hits[0]?.jaccard, 1);
	assert.equal(first.hits[0]?.shared, 3);
	assert.equal(first.hits[0]?.match, "海辺");
	const rest = api.similar(pages, { book: "0", page: 1 }, 2, 1, 1, 3);
	assert.equal(rest.hits[0]?.jaccard, 1 / 6);
	assert.equal(rest.next, null);
	assert.equal(api.similar(pages, { book: "0", page: 1 }, 2, 2, 0, 3).total, 1);
	assert.throws(() => api.similar(pages, { book: "4", page: 1 }, 2, 1, 0, 1));
	assert.throws(() => api.similar(pages, { book: "1", page: 2 }, 2, 1, 0, 1));
});
