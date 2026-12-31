import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps maximal spans of primitive phrases on one line", async () => {
	const api = await import("../src/analysis/phrase-periods.mts").catch(
		() => null,
	);
	assert(api);
	const line = "😀か\u3099木か\u3099木か\u3099木か\u3099";
	const runs = (text: string, minPeriod = 2, min = 3) =>
		Array.from(api.phrasePeriods(text, minPeriod, min));
	assert.deepEqual(runs(line), [
		{ start: 2, unitEnd: 5, end: 13, period: 2, copies: 3, remainder: 1 },
	]);
	assert.deepEqual(runs(line, 2, 4), []);
	assert.deepEqual(runs("木".repeat(64)), []);
	assert.deepEqual(runs("木目".repeat(32), 3), []);
	for (const br of ["\n", "\r", "\r\n", "\u2028", "\u2029"]) {
		const piece = "花 茎".repeat(2);
		assert.deepEqual(runs(`${piece}${br}${piece}`), []);
		assert.deepEqual(
			runs(`${piece}花 茎${br}${piece}`).map((x) => x.end),
			[9],
		);
	}
});

test("keeps two overlapping runs and a partial copy at the boundary", async () => {
	const { phrasePeriods } = await import("../src/analysis/phrase-periods.mts");
	const runs = [...phrasePeriods("木水木水木水木水木火木火木火木火木", 2, 4)];
	assert.deepEqual(runs, [
		{ start: 0, unitEnd: 2, end: 9, period: 2, copies: 4, remainder: 1 },
		{ start: 8, unitEnd: 10, end: 17, period: 2, copies: 4, remainder: 1 },
	]);
	const [long] = [...phrasePeriods("ab".repeat(131072), 2, 4)];
	assert.equal(long?.copies, 131072);
});
