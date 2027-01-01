import assert from "node:assert/strict";
import test from "node:test";

test("maps normalized code points to complete visible source spans", async () => {
	const mod = await import("../src/analysis/normalized-spans.mts").catch(
		() => null,
	);
	assert(mod);
	const { approximateQuery: find } = mod;
	assert.deepEqual(find("株式会社", 1)("  ㍿  "), {
		start: 2,
		end: 3,
		edits: 0,
	});
	assert.deepEqual(find("式会社", 1)("㍿"), { start: 0, end: 1, edits: 1 });
	assert.equal(find("株式会社", 1)("株主"), undefined);
	const s = " 𠮷\u200bｶﾞ \nは\u3099";
	assert.deepEqual(find("𠮷ガば", 1)(s), { start: 1, end: s.length, edits: 0 });
	assert.deepEqual(find("𠮷がば", 1)(s), { start: 1, end: s.length, edits: 1 });
	assert.deepEqual(find("aος", 1)("ＡΟΣ"), { start: 0, end: 3, edits: 0 });
	assert.deepEqual(find("a𠮷c", 1)("abc"), { start: 0, end: 3, edits: 1 });
	assert.equal(find("駅前通り", 1)("前畑り"), undefined);
	assert.equal(find("民俗舞踊", 1)("民俗太鼓"), undefined);
	assert.throws(() => find("㍿".repeat(31), 1));
	assert.throws(() => find(" a　b\n", 1));
	assert.throws(() => find("abcdef", 3));
	assert.equal(find("abcdefg", 3)("axbcdyyy"), undefined);
	assert.equal(find("abcdefg", 3)("axcxe xg")?.edits, 3);
});
