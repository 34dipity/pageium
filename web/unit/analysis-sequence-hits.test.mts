import assert from "node:assert/strict";
import { test } from "node:test";

test("locates overlapping sequences at exact offsets and respects field and order", async () => {
	const api = await import("../src/analysis/sequence-hits.mts").catch(
		() => null,
	);
	assert(api);
	const page = {
		book: "b",
		page: 1,
		text: "🍉猫と猫と猫。猫が走った。",
		url: "u",
		record: "r",
	};
	const a = api.sequenceHits([page], ["ねこ", "と", "ネコ"], "reading", 0, 1);
	assert.deepEqual([a.total, a.books, a.pages, a.next], [2, 1, 1, 1]);
	assert.equal(a.hits[0]?.context.match, "猫と猫");
	assert.equal(a.hits[0]?.context.record, "r");
	assert.deepEqual(
		a.hits[0]?.words.map((w) => [w.start, w.end, w.surface]),
		[
			[2, 3, "猫"],
			[3, 4, "と"],
			[4, 5, "猫"],
		],
	);
	const b = api.sequenceHits([page], ["猫", "と", "猫"], "surface", 1, 1);
	assert.equal(b.hits[0]?.context.start, 4);
	assert.equal(b.next, null);
	const check = (terms: string[]) =>
		api.sequenceHits([page], terms, "lemma", 0, 2);
	assert.equal(check(["走る", "が"]).total, 0);
	assert.equal(check(["猫", "走る"]).total, 0);
	assert.equal(check(["が", "走る"]).hits[0]?.context.match, "が走っ");
});
