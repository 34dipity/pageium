import assert from "node:assert/strict";
import { test } from "node:test";

test("maps adjacent edits to reversible grapheme ranges in both readings", async () => {
	const api = await import("../src/analysis/edit-ranges.mts").catch(() => null);
	assert(api);
	const { editRanges } = api;
	const a = "𠮷か\u3099、11。森\r\n鳥";
	const b = "𠮷が、に。森\r\n荒鳥";
	assert.deepEqual(
		editRanges(a, b).map((r) => [
			a.slice(r.originalStart, r.originalEnd),
			b.slice(r.start, r.end),
			r.coarse,
		]),
		[
			["か\u3099", "が", false],
			["11", "に", false],
			["", "荒", false],
		],
	);
	for (const [s, t] of [
		[a, b],
		[b, a],
		["川川", "川"],
		["", "空"],
		["森", ""],
		["人\u200d人", "人"],
		["a".repeat(164), "b".repeat(197)],
	] as const) {
		let left = s,
			right = t;
		const ranges = editRanges(s, t);
		for (const r of ranges.reverse()) {
			const { start, end, originalStart: i, originalEnd: j } = r;
			left = `${left.slice(0, i)}${t.slice(start, end)}${left.slice(j)}`;
			right = `${right.slice(0, start)}${s.slice(i, j)}${right.slice(end)}`;
		}
		assert.equal(left, t);
		assert.equal(right, s);
	}
	assert.deepEqual(editRanges(a, a), []);
	assert.deepEqual(editRanges(`𠮷${"川".repeat(129)}浜`, "𠮷浜"), [
		{ originalStart: 2, originalEnd: 131, start: 2, end: 2, coarse: true },
	]);
});
