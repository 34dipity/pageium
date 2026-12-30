import assert from "node:assert/strict";
import { test } from "node:test";

test("matches the shortest path for every pair of binary strings through length five", async () => {
	const api = await import("../src/analysis/edit-steps.mts").catch(() => null);
	assert(api);
	const memo = new Map<string, number>();
	function cost(a: string, b: string): number {
		const key = JSON.stringify([a, b]);
		const known = memo.get(key);
		if (known !== undefined) return known;
		if (!a || !b) return a.length + b.length;
		const x = a.slice(1),
			y = b.slice(1);
		const n = a[0] === b[0] ? cost(x, y) : 1 + Math.min(cost(x, b), cost(a, y));
		memo.set(key, n);
		return n;
	}
	const inputs = Array.from({ length: 63 }, (_, i) =>
		(i + 1).toString(2).slice(1),
	);
	for (const a of inputs)
		for (const b of inputs) {
			const changes = api.editSteps([...a], [...b]);
			assert(changes);
			assert.equal(changes.length, cost(a, b));
			let i = 0,
				j = 0;
			for (const { x, y, deletion } of changes) {
				assert(x >= i && y >= j);
				assert.equal(a.slice(i, x), b.slice(j, y));
				i = x + Number(deletion);
				j = y + Number(!deletion);
				assert(i <= a.length && j <= b.length);
			}
			assert.equal(a.slice(i), b.slice(j));
		}
	assert.equal(api.editSteps([], Array(129).fill("q")), null);
	assert.equal(api.editSteps(Array(65).fill("a"), Array(65).fill("b")), null);
	assert.equal(
		api.editSteps(Array(64).fill("a"), Array(64).fill("b"))?.length,
		128,
	);
});
