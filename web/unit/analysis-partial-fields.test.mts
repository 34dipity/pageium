import assert from "node:assert/strict";
import test from "node:test";

const cells = (raws: string[]) =>
	raws.map((text, i) => ({
		page: 1,
		line: i + 1,
		column: 2,
		start: 3,
		end: 3 + text.length,
		text,
		issue: null,
	}));
test("distinguishes a marked gap from a literal field", async () => {
	const api = await import("../src/analysis/partial-fields.mts").catch(
		() => null,
	);
	assert(api);
	const rows = cells([
		" □か\u3099 𠮷 ",
		"が 𠮷",
		"□",
		"　",
		"－",
		"A□□□〓",
		"A□□□□□",
	]);
	const targets = api.prepareFields(rows, "target", "keep");
	assert.deepEqual(
		targets.fields.map((f) => f.units),
		[
			[null, "が", " ", "𠮷"],
			["A", null, null, null, null],
		],
	);
	assert.deepEqual(targets.summary.skipped, {
		complete: 1,
		noAnchor: 1,
		blank: 1,
		dash: 1,
		markers: 1,
	});
	const reference = api.prepareFields(rows, "reference", "ignore_ascii");
	assert.deepEqual(
		reference.fields.map((f) => f.units),
		[["が", "𠮷"]],
	);
	assert.equal(reference.summary.skipped.marked, 4);
});
