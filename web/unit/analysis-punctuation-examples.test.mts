import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("paginates examples beside a comma across original and current pages", async () => {
	const args = {
		reading: "一",
		left: "が",
		right: "、",
		boundary: "punctuation",
		source: "original",
		take: 1,
		skip: 1,
	};
	const source = {
		base: "x/",
		books: async () => [{ id: "4".repeat(64), title: "sample", folder: "" }],
		text: async () => ({
			pages: ["修正", "月が一、", "月が一。"],
			originals: { 1: "か\u3099一、" },
		}),
	};
	const res = await execute(
		"reading_examples",
		args,
		source,
		new AbortController().signal,
	);
	assert(res.ok, res.text);
	const { items, total, pages, next } = JSON.parse(res.text);
	assert.deepEqual([total, pages, next, items[0].page], [2, 2, null, 2]);
});
