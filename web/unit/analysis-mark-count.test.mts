import assert from "node:assert/strict";
import { test } from "node:test";

test("counts distinct pages and books and cites the mark or its two neighbors", async () => {
	const api = await import("../src/analysis/mark-count.mts").catch(() => null);
	assert(api);
	const t = new api.MarkCount();
	const page = { page: 1, url: "u", book: "a", text: "海」辺" };
	const m = { left: "海", right: "辺", from: 0, start: 1, end: 2, to: 3 };
	assert.equal(t.result(false).sample, null);
	t.add(page, m);
	t.add(page, m);
	t.add({ ...page, book: "b" }, m);
	const r = t.result(true);
	assert.deepEqual(
		[r.count, r.pages, r.books, r.sample?.match],
		[3, 2, 2, "」"],
	);
	const direct = new api.MarkCount();
	direct.add({ ...page, text: "海辺" }, { ...m, end: 1, to: 2 });
	assert.equal(direct.result(false).sample?.match, "海辺");
});
