import assert from "node:assert/strict";
import { test } from "node:test";

test("measures the least ink and the closest pair of printed characters", async () => {
	const api = await import("../tests/printed-characters.mts").catch(() => null);
	assert(api);
	const sample = (start: number, n: number) =>
		Array.from({ length: 54 * 90 }, (_, i) => i >= start && i < start + n);
	const a = sample(0, 180),
		b = sample(180, 150),
		c = sample(256, 120);
	const measure = (last: boolean[]) => api.characterInk([a, b, last]);
	assert.deepEqual(measure(c), { minInk: 120, minDifference: 122 });
	assert.equal(measure(sample(0, 0)).minInk, 0);
	assert.equal(measure(a).minDifference, 0);
	assert.deepEqual(measure(sample(330, 100)), {
		minInk: 100,
		minDifference: 250,
	});
	assert.equal(measure(sample(255, 150)).minDifference, 150);
	assert.throws(() => measure([]));
	assert.throws(() => api.characterInk([a, b]));
});
