import assert from "node:assert/strict";
import { test } from "node:test";

test("finds the matches shared by all longest increasing subsequences", async () => {
	const api = await import("../src/analysis/common-order.mts").catch(
		() => null,
	);
	assert(api);
	const check = (order: number[]) => {
		let common = new Set<number>(),
			best = 0;
		for (let mask = 0; mask < 2 ** order.length; mask++) {
			const row = order.filter((_, i) => mask & (1 << i));
			if (
				row.length < best ||
				row.some((v, i) => i > 0 && v <= (row[i - 1] ?? -1))
			)
				continue;
			if (row.length === best)
				common = new Set(row.filter((v) => common.has(v)));
			else {
				best = row.length;
				common = new Set(row);
			}
		}
		assert.deepEqual(api.commonOrder(order), common, JSON.stringify(order));
	};
	function visit(left: number[], order: number[]) {
		if (left.length === 0) check(order);
		for (const value of left)
			visit(
				left.filter((x) => x !== value),
				[...order, value],
			);
	}
	for (let i = 0; i <= 6; i++)
		visit(
			Array.from({ length: i }, (_, n) => n * 3 + 2),
			[],
		);
	assert.equal(
		api.commonOrder(Array.from({ length: 16384 }, (_, i) => i)).size,
		16384,
	);
	assert.equal(
		api.commonOrder(Array.from({ length: 16384 }, (_, i) => 16384 - i)).size,
		0,
	);
});
