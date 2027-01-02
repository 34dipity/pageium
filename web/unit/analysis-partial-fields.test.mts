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

test("keeps literal graphemes and counts every excluded field once", async () => {
	const api = await import("../src/analysis/partial-fields.mts");
	const raws = [
		" □か\u3099 𠮷 ",
		"〓👩\u200d🔬\uFFFD",
		"A□□〓\uFFFD",
		"□",
		"〓 □",
		"　 ",
		"－",
		"海",
		"□\uFE0F潮",
		"潮\uFFFD\u0301",
		"□a□□□□",
		"□\ud800",
		"□\u200b",
		"春\t□",
		"潮\u3000□",
		"＼□［",
		"①□",
		"ー□",
		"か\u3099 𠮷",
		"か\u3099𠮷",
		"□\u3099な",
		"□ \u0300",
		"□\u0000",
		"が　𠮷",
		"あ□\uFE0F",
		"　・.□　",
	];
	const rows = cells(raws);
	const targets = api.prepareFields(rows, "target", "keep");
	assert.equal(targets.summary.selected, raws.length);
	assert.equal(targets.summary.eligible, 9);
	assert.deepEqual(targets.summary.skipped, {
		blank: 1,
		dash: 1,
		invalid: 4,
		markers: 5,
		noAnchor: 2,
		complete: 4,
	});
	assert.deepEqual(
		targets.fields.map((r) => r.units),
		[
			[null, "が", " ", "𠮷"],
			[null, "👩\u200d🔬", null],
			["A", null, null, null, null],
			["春", "\t", null],
			["潮", "　", null],
			["＼", null, "［"],
			["①", null],
			["ー", null],
			["・", ".", null],
		],
	);
	const compact = api.prepareFields(rows, "target", "ignore_ascii");
	assert.deepEqual(compact.fields[0]?.units, [null, "が", "𠮷"]);
	assert.deepEqual(compact.fields.slice(1), targets.fields.slice(1));
	assert.deepEqual(compact.fields[0]?.cell, {
		page: 1,
		line: 1,
		column: 2,
		start: 3,
		end: 11,
		text: raws[0],
	});
	const references = api.prepareFields(rows, "reference", "ignore_ascii");
	assert.deepEqual(
		references.fields.map((r) => r.units),
		[["海"], ["が", "𠮷"], ["が", "𠮷"], ["が", "　", "𠮷"]],
	);
	assert.equal(references.summary.skipped.marked, 16);
	for (const result of [targets, compact, references]) {
		assert.equal(
			result.summary.selected,
			result.fields.length +
				Object.values(result.summary.skipped).reduce((a, b) => a + b, 0),
		);
	}
});
