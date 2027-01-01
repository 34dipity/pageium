import assert from "node:assert/strict";
import { test } from "node:test";
import { clusters } from "../src/analysis/pages.mts";
import * as module from "../src/analysis/reading-contexts.mts";

test("checks a span at a known offset with the same Japanese boundaries as a literal", () => {
	assert("readingAt" in module);
	const text = "📖字か\u3099\r\n12国道。字が12国道。字が\n12\n国道";
	const parts = clusters.segment(text);
	const hits = Array.from(text.matchAll(/12/gu), ({ index }) =>
		module.readingAt(text, parts, index, index + 2, 2, "all"),
	);
	assert.deepEqual(hits[0], {
		left: "字が",
		right: "国道",
		at: { from: 2, start: 7, end: 9, to: 11 },
	});
	assert.equal(hits[2], undefined);
	assert.deepEqual(
		hits.slice(0, 2),
		Array.from(module.aroundReading(text, "12", 2, "all")),
	);
	assert.equal(module.readingAt(text, parts, 7, 9, 2, "inline"), undefined);
	assert.equal(module.readingAt(text, parts, 7, 8, 2, "all"), undefined);
});
