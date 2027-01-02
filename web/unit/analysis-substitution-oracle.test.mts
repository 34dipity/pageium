import assert from "node:assert/strict";
import test from "node:test";

test("checks both offsets and the entire replacement for earlier edits", async () => {
	const api = await import("../src/analysis/revision-agreement.mts").catch(
		() => null,
	);
	assert(api);
	const page = {
		text: "𠮷に雨。朝の光",
		original: "𠮷11雨。朝11光",
		page: 1,
		book: "A",
		url: "source",
	};
	const at = { page, start: 2, end: 4, output: "に" };
	const later = { page, start: 7, end: 9, output: "の" };
	const choices = [
		at,
		later,
		{ ...at, end: 3 },
		{ ...at, start: 3 },
		{ ...at, output: "の" },
		{ ...later, output: "に" },
	];
	assert.deepEqual([...api.agreement(choices)], [at, later]);
});
