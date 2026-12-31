import assert from "node:assert/strict";
import { test } from "node:test";

test("cites both source clusters of a mismatch after skipping an earlier hit", async () => {
	const api = await import("../src/analysis/quality-hits.mts").catch(
		() => null,
	);
	assert(api);
	const pages = [
		"𠮷㍍ 〔資料」\n（本文】",
		"「x.y(1」〔図）",
		"  \t\u200b",
	].map((text, i) => ({ text, book: "b", page: i + 1, url: `u${i}` }));
	const r = api.qualityHits(pages, "bracket", 1, 1);
	assert.deepEqual([r.total, r.pages, r.next], [3, 2, 2]);
	const row = r.items[0];
	assert(row);
	assert.equal(row.start, 12);
	assert.equal(row.match, "】");
	assert.equal(row.opening?.match, "（");
	assert.equal(row.opening?.start, 9);
	assert.equal(row.expected, ")");
	assert.equal(row.url, "u0");
	const last = api.qualityHits(pages, "bracket", 2, 2);
	assert.equal(last.items[0]?.match, "）");
	assert.equal(last.items[0]?.opening?.match, "〔");
	assert.equal(last.next, null);
	const empty = api.qualityHits(pages, "empty", 0, 2);
	assert.equal(empty.total, 1);
	assert.equal(empty.items[0]?.start, null);
});
