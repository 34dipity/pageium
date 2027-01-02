import assert from "node:assert/strict";
import test from "node:test";

test("counts code points within physical lines and preserves source offsets", async () => {
	const api = await import("../src/analysis/line-pairs.mts").catch(() => null);
	assert(api);
	const counts = new Map<string, number>();
	const text = "　Ａ2\u200b𠮷\r\n\rカ\u3099\n１𠮷\u2028𠮷\u2029終";
	const rows = api.countLines(text, counts);
	assert.deepEqual(
		rows.map(({ start, end, length, first, last }) => [
			text.slice(start, end),
			length,
			first,
			last,
		]),
		[
			["　Ａ2\u200b𠮷", 3, "a", "𠮷"],
			["", 0, "", ""],
			["カ\u3099", 1, "ガ", "ガ"],
			["１𠮷", 2, "0", "𠮷"],
			["𠮷", 1, "𠮷", "𠮷"],
			["終", 1, "終", "終"],
		],
	);
	assert.deepEqual(
		[...counts].sort(),
		Object.entries({
			"0": 2,
			𠮷: 3,
			a: 1,
			ガ: 1,
			終: 1,
			a0: 1,
			"0𠮷": 2,
		}).sort(),
	);
	assert.deepEqual(api.countLines("", counts), []);
	assert.equal(api.countLines("a\n", counts).length, 1);
	assert.equal(counts.get("a"), 2);
	assert(!counts.has("終a"));
});
