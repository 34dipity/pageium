import assert from "node:assert/strict";
import { test } from "node:test";
import { aroundReading } from "../src/analysis/reading-contexts.mts";

test("keeps source offsets across a single break beside an intact literal", async () => {
	const layout = await import("../src/analysis/reading-layout.mts").catch(
		() => null,
	);
	assert(layout);
	assert(layout.readingLayout.accepts("wrapped"));
	assert(layout.readingLayout.accepts("all"));
	assert(!layout.readingLayout.accepts("both"));
	for (const br of ["\n", "\r", "\r\n", "\u2028"]) {
		for (const [before, after] of [
			[br, ""],
			["", br],
		] as const) {
			const head = "🚲。",
				left = "か\u3099丘",
				right = "通り";
			const text = [head, left, before, "10", after, right].join("");
			const from = head.length,
				start = from + left.length + before.length,
				end = start + 2;
			const found = [
				{ left: "が丘", right, at: { from, start, end, to: text.length } },
			];
			assert.deepEqual([...aroundReading(text, "10", 2, "wrapped")], found);
			assert.deepEqual([...aroundReading(text, "10", 2, "all")], found);
			assert.deepEqual([...aroundReading(text, "10", 2)], []);
		}
	}
	for (const bad of [
		"丘\n\n10通",
		"丘\r\n\n10通",
		"丘\n10\n通",
		"丘\n 10通",
		"丘10 \n通",
		"丘10\n。通",
		"丘1\n0通",
		"丘\u202910通",
		"丘10\t通",
		"丘\n10\u3099通",
	])
		assert.deepEqual([...aroundReading(bad, "10", 1, "all")], []);
	for (const text of ["が\n丘10通り", "が丘10通\nり"])
		assert.deepEqual([...aroundReading(text, "10", 2, "all")], []);
	const find = (layout: "inline" | "wrapped" | "all") =>
		Array.from(
			aroundReading("山山\n山山山山", "山山", 1, layout),
			(p) => p.at.start,
		);
	assert.deepEqual(find("inline"), [4]);
	assert.deepEqual(find("wrapped"), [3]);
	assert.deepEqual(find("all"), [3, 4]);
});
