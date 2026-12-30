import assert from "node:assert/strict";
import { test } from "node:test";

test("prepares each unique visible page once and reuses valid vectors by digest", async () => {
	const api = await import("../src/analysis/prepare-vectors.mts").catch(
		() => null,
	);
	assert(api);
	const { pageKey } = await import("../src/embedded-pages.mts");
	const rows = new Map<string, Float32Array>();
	const v = new Float32Array(384);
	v[2] = 1;
	const saved = new Map([
		[pageKey("山"), v],
		[pageKey("昨日"), v],
	]);
	const pages = ["海", "海", "　", "山", "星".repeat(401)].map((text) => ({
		text,
		book: "b",
		page: 1,
		url: "u",
	}));
	let inputs = 0;
	const result = await api.prepare(
		pages,
		{ add: (key, values) => rows.set(key, values) },
		{ get: (k) => saved.get(k) ?? null },
		async () => {
			inputs++;
			return v;
		},
	);
	assert.deepEqual(
		[result.embedded, result.reused, result.passages, inputs, rows.size],
		[2, 1, 4, 3, 3],
	);
	assert.equal(rows.get(pageKey("星".repeat(401)))?.length, 768);
	assert(!rows.has(pageKey("昨日")));
	await assert.rejects(
		api.prepare(pages, { add: () => {} }, undefined, async () =>
			v.map(() => NaN),
		),
	);
});

test("rebuilds rows with invalid values while preserving valid vectors and store errors", async () => {
	const { prepare } = await import("../src/analysis/prepare-vectors.mts");
	const good = new Float32Array(384);
	good[0] = 1;
	const values = [
		good.slice(1),
		new Float32Array(384),
		good.map(() => Infinity),
		good.map(() => NaN),
		good.map((v) => v * 2),
		good,
	];
	const pages = values.map((_, i) => ({
		text: String(i),
		book: "b",
		page: i + 1,
		url: "u",
	}));
	const saved: Float32Array[] = [];
	const add = (_key: string, v: Float32Array) => saved.push(v);
	const result = await prepare(
		pages,
		{ add },
		{ get: () => values.shift() ?? null },
		async () => good,
	).catch(() => null);
	assert.deepEqual(result, { embedded: 5, reused: 1, passages: 6 });
	assert.equal(saved.length, 6);
	for (const v of saved) assert.deepEqual(v, good);
	await assert.rejects(
		prepare(
			pages,
			{ add },
			{
				get: () => {
					throw new Error("read failure");
				},
			},
			async () => good,
		),
		/read failure/,
	);
});
