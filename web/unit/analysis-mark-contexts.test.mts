import assert from "node:assert/strict";
import { test } from "node:test";

test("compares both readings across the selection before pagination", async () => {
	const api = await import("../src/analysis/mark-contexts.mts").catch(
		() => null,
	);
	assert(api);
	const a = {
		book: "a",
		page: 1,
		url: "p",
		text: "𠮷」海。か\u3099」あ。が」あ。があ。",
	};
	const p = [
		a,
		{ ...a, page: 2, text: "が」あ。か\u3099あ。海」山。" },
		{ ...a, book: "b", text: "があ。があ。𠮷海。" },
	];
	const opt = { mark: "」", min: 1, skip: 0, take: 1 };
	const r = api.markContexts(p, opt);
	assert.deepEqual([r.total, r.next, r.occurrences, r.pages], [3, 1, 5, 2]);
	const x = r.items[0];
	assert(x);
	assert.deepEqual(
		[x.left, x.right, x.marked.count, x.marked.pages, x.marked.books],
		["が", "あ", 3, 2, 1],
	);
	assert.deepEqual(
		[x.adjacent.count, x.adjacent.pages, x.adjacent.books],
		[4, 3, 2],
	);
	assert.equal(x.marked.sample?.match, "」");
	assert.equal(x.marked.sample?.start, 7);
	assert.equal(x.adjacent.sample?.match, "があ");
	const n = api.markContexts(p, { ...opt, skip: 1, take: 2 });
	assert.equal(n.items[0]?.adjacent.sample?.match, "𠮷海");
	assert.equal(n.items[1]?.adjacent.count, 0);
	assert.equal(n.items[1]?.adjacent.sample, null);
	assert.equal(api.markContexts(p, { ...opt, min: 2 }).total, 1);
	assert.equal(api.markContexts(p, { ...opt, script: "kana" }).total, 1);
});
