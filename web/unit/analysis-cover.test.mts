import assert from "node:assert/strict";
import { test } from "node:test";

test("finds the earliest shortest span for all terms in every short sequence", async () => {
	const api = await import("../src/analysis/cover.mts").catch(() => null);
	assert(api);
	const { cover } = api;
	const query = ["a", "b", "c"];
	for (let n = 0; n < 4096; n++) {
		const keys = Array.from(
			{ length: 6 },
			(_, i) => "abcd"[(n >> (2 * i)) & 3] ?? "",
		);
		const all = [];
		for (let i = 0; i < keys.length; i++) {
			for (let j = i + 1; j <= keys.length; j++) {
				const tokens = keys.slice(i, j);
				if (query.every((q) => tokens.includes(q)))
					all.push({ start: i, length: j - i });
			}
		}
		const expected = all.sort((a, b) => a.length - b.length)[0];
		const hit = cover(keys, query);
		if (!expected) {
			assert.equal(hit, undefined);
			continue;
		}
		assert(hit);
		assert.deepEqual(
			[Math.min(...hit), Math.max(...hit) + 1],
			[expected.start, expected.start + expected.length],
		);
		assert.deepEqual(
			hit.map((i) => keys[i]),
			query,
		);
	}
	assert.deepEqual(cover(["b", "b", "a"], ["a", "b"]), [2, 1]);
});
