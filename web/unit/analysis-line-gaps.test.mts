import assert from "node:assert/strict";
import test from "node:test";

test("finds internal spaces after punctuation in the original line", async () => {
	const api = await import("../src/analysis/line-gaps.mts").catch(() => null);
	assert(api);
	const full = "語".repeat(16),
		example = "𠮷、\t　駅。 先";
	const prefix = ["序", "目、 次", "", ...Array(12).fill(full)]
		.join("\r\n")
		.concat("\u2028");
	const text = `${prefix}${example}\n海。　\n${full}\n駅　前の話\n\n町、 屋根`;
	const [hit, ...rest] = api.lineGaps(text, 4);
	assert(hit);
	assert.equal(rest.length, 0);
	assert.equal(hit.line, 16);
	assert.equal(hit.length, 5);
	assert.equal(hit.usual, 16);
	assert.equal(hit.neighbor, 15);
	assert.equal(hit.shortfall, 11);
	assert.equal(hit.beforeQuote, false);
	const dialogue = api.lineGaps(
		`${prefix}答えた。 友人は、\n 「明日は休みです」`,
		4,
	);
	assert.equal(dialogue[0]?.beforeQuote, true);
	assert.equal(text.slice(hit.start, hit.end), example);
	assert.deepEqual(
		hit.spaces.map(({ start, end }) => text.slice(start, end)),
		["\t　", " "],
	);
	assert.equal(hit.spaces[0]?.start, prefix.length + 3);
	assert.deepEqual(api.lineGaps(text, 12), []);
	assert.deepEqual(api.lineGaps("島。 海", 4), []);
});
