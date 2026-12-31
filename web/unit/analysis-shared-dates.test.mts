import assert from "node:assert/strict";
import { test } from "node:test";

test("counts complete dates once per book and keeps repeated entries", async () => {
	const api = await import("../src/analysis/shared-dates.mts").catch(
		() => null,
	);
	assert(api);
	const records = (book: string, page: number, ...lines: string[]) => ({
		book,
		page,
		text: ["2000年", "月日　地域", ...lines].join("\n"),
		url: "link",
	});
	const a = "2・29　春",
		b = "1・1　冬",
		bad = "2・30　梅";
	const list = [
		records("a", 1, a, a, b, bad),
		records("a", 2, b, "3・1　別"),
		records("b", 1, b, a, bad),
		records("c", 1, a),
	];
	const r = api.sharedDates(list, {
		year: undefined,
		month: undefined,
		day: undefined,
		source: "current",
	});
	assert.equal(r.entries, 8);
	assert.equal(r.dates.size, 3);
	const found = r.dates.get(20000229);
	assert(found);
	assert.equal(found.count, 4);
	assert.equal(found.books, 3);
	assert.equal(found.pages, 3);
	assert.deepEqual(
		found.samples.map((v) => v.page.book),
		["a", "b"],
	);
	const jan = r.dates.get(20000101);
	assert.equal(jan?.books, 2);
	assert.equal(jan?.pages, 3);
});
