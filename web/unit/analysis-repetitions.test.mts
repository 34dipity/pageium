import assert from "node:assert/strict";
import { test } from "node:test";

test("traces repeated text across pages without inflating the page count", async () => {
	const api = await import("../src/analysis/repetitions.mts").catch(() => null);
	assert(api);
	const pages = [
		"東の町は広い。東の町は広い。\n案内",
		"東の 町は広い。\n案内",
		"案内\n北の森。",
	].map((text, i) => ({ text, page: i + 1, book: i ? "b" : "a", url: "u" }));
	const found = api.repetitions(pages, "sentence", 6, 2, 0, 10);
	assert.equal(found.total, 1);
	assert.equal(found.items[0]?.pages, 2);
	assert.equal(found.items[0]?.count, 3);
	assert.equal(found.items[0]?.first.match, "東の町は広い。");
	assert.equal(found.items[0]?.other?.match, "東の 町は広い。");
	assert.equal(found.items[0]?.other?.book, "b");
	const lines = api.repetitions(pages, "line", 2, 3, 0, 10);
	assert.equal(lines.total, 1);
	assert.equal(lines.items[0]?.pages, 3);
	assert.equal(lines.items[0]?.first.match, "案内");
	assert.equal(
		api.repetitions(pages.slice(0, 1), "sentence", 2, 2, 0, 10).total,
		0,
	);
});
