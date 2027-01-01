import assert from "node:assert/strict";
import { test } from "node:test";
import { digitContexts } from "../src/analysis/digit-contexts.mts";

test("traces each digit group to its first unnormalized occurrence in the requested source", () => {
	const page = {
		book: "b",
		page: 1,
		url: "u",
		text: "日々の話",
		original: "🌾か\u3099\r\n０1道。山01字。山01字",
	};
	const selection = [
		page,
		{ book: "b", page: 2, url: "u", text: "が01道と01う。山01字" },
	];
	const pick = { neighbors: "other", source: "original" } as const;
	const r = digitContexts(selection, "01", 0, 1, "all", pick);
	assert.deepEqual([r.total, r.occurrences, r.pages, r.next], [2, 5, 2, 1]);
	const row = digitContexts(selection, "01", 1, 1, "all", pick).items[0];
	assert(row);
	const { pattern, left, digits, right, count, pages, sample: h } = row;
	assert.deepEqual(
		[pattern, left, digits, right, count, pages],
		["が01道", "が", "01", "道", 2, 2],
	);
	assert.deepEqual(
		[h.page, h.source, h.from, h.start, h.end, h.to, h.match],
		[1, "original", 2, 6, 8, 9, "０1"],
	);
	const current = digitContexts(selection, undefined, 0, 20, "all", {
		...pick,
		source: "current",
		left: "か\u3099",
	});
	assert.equal(current.occurrences, 1);
	assert.equal(current.items[0]?.sample.source, "current");
});
