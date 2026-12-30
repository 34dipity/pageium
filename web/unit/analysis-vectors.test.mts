import assert from "node:assert/strict";
import { test } from "node:test";

test("looks up vectors by current page text and refuses incomplete or invalid rows", async () => {
	const api = await import("../src/analysis/vectors.mts").catch(() => null);
	assert(api);
	const { pageKey } = await import("../src/embedded-pages.mts");
	const pages = ["海", "", "山", "空".repeat(401)].map((text, i) => ({
		book: "b",
		page: i + 1,
		url: "u",
		text,
	}));
	const v = new Float32Array(384);
	v[0] = 1;
	const stale = pageKey("鳥");
	const keys: string[] = [];
	const rows = new Map([
		[stale, v],
		[pageKey("海"), v],
		[pageKey("空".repeat(401)), new Float32Array([...v, ...v])],
	]);
	const store = {
		get: (key: string) => {
			keys.push(key);
			return rows.get(key) ?? null;
		},
	};
	const { indexed, coverage } = api.lookup(pages, store);
	assert.deepEqual(
		indexed.map((p) => p.page.page),
		[1, 4],
	);
	assert.deepEqual(coverage, {
		indexed: 2,
		blank: 1,
		unindexed: 1,
		passages: 3,
	});
	assert(!keys.includes(stale));
	for (const value of [
		v.slice(1),
		new Float32Array(384),
		v.map(() => NaN),
		v.map((n) => 2 * n),
	]) {
		rows.set(pageKey("海"), value);
		assert.throws(() => api.lookup(pages, store));
	}
});

test("closes a read only vector store after a query", async () => {
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const value = new Float32Array(384);
	const db = new EmbeddedPages(":memory:", false);
	const key = pageKey("海");
	db.add(key, value);
	assert(db.get(key));
	assert("close" in db && typeof db.close === "function");
	db.close();
	assert.throws(() => db.get(key));
});
