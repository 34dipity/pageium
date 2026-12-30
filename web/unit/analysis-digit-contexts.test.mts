import assert from "node:assert/strict";
import { test } from "node:test";

test("groups digit strings between hiragana while preserving printed width and leading zeros", async () => {
	const api = await import("../src/analysis/digit-contexts.mts").catch(
		() => null,
	);
	assert(api);
	const p = {
		book: "b",
		page: 1,
		url: "u",
		text: "と１５う15と ね15こ ね15こ ね15こ 3月 あ12345る",
	};
	const pages = [
		p,
		{ ...p, page: 2, text: "と15う。の０１が。し\u309901か。じ01か。" },
	];
	const r = api.digitContexts(pages, "15", 0, 1);
	assert.deepEqual([r.total, r.pages, r.occurrences, r.next], [3, 2, 6, 1]);
	const row = r.items[0];
	assert(row);
	assert.deepEqual(
		[row.pattern, row.pages, row.count, row.sample.match, row.sample.start],
		["と15う", 2, 2, "１５", 1],
	);
	assert.equal(api.digitContexts(pages, "15", 1, 1).items[0]?.count, 3);
	const zero = api.digitContexts(pages, "01", 0, 20);
	assert.deepEqual(
		[zero.total, zero.pages, zero.occurrences, zero.next],
		[2, 1, 3, null],
	);
	assert.equal(zero.items[0]?.pattern, "じ01か");
	assert.equal(api.digitContexts(pages, undefined, 0, 20).occurrences, 9);
	assert.equal(api.digitContexts(pages, "1", 0, 20).total, 0);
});
