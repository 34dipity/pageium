import assert from "node:assert/strict";
import { test } from "node:test";
import { digitContexts } from "../src/analysis/digit-contexts.mts";

test("groups wrapped digit strings without losing width or double counting pages", () => {
	const texts = [
		"📚し\u3099\r\n０1か2と。じ０１か。じ\n01か",
		"じ01\u2028か。か\r2と。か2と",
		"じ\n01\nか。じ\n\n01か。じ\u202901か。じ\n 01か。じ0\n1か。じ12345か。じ01\n、か",
	];
	const pages = texts.map((text, i) => ({
		book: "b",
		page: i + 1,
		text,
		url: "u",
	}));
	const wrapped = digitContexts(pages, undefined, 0, 1, "wrapped");
	assert.deepEqual(
		[wrapped.pages, wrapped.occurrences, wrapped.total, wrapped.next],
		[2, 4, 2, 1],
	);
	const first = wrapped.items[0];
	assert(first);
	assert.deepEqual([first.pattern, first.pages, first.count], ["じ01か", 2, 3]);
	assert.deepEqual(
		[first.sample.match, first.sample.start, first.sample.end],
		["０1", 6, 8],
	);
	assert.equal(
		digitContexts(pages, undefined, 1, 1, "wrapped").items[0]?.pattern,
		"か2と",
	);
	const both = digitContexts(pages, undefined, 0, 20, "all");
	assert.deepEqual(
		[both.pages, both.occurrences, both.total, both.next],
		[2, 7, 2, null],
	);
	assert.deepEqual(
		both.items.map((x) => [x.pattern, x.pages, x.count]),
		[
			["じ01か", 2, 4],
			["か2と", 2, 3],
		],
	);
	assert.equal(digitContexts(pages, "01", 0, 20, "wrapped").occurrences, 3);
	assert.equal(digitContexts(pages, "1", 0, 20, "all").occurrences, 0);
	assert.deepEqual(
		digitContexts(pages, undefined, 0, 20, "inline"),
		digitContexts(pages, undefined, 0, 20),
	);
	assert.equal(digitContexts(pages, undefined, 0, 20).occurrences, 3);
});
