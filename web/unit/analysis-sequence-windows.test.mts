import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps repeated words in order without counting the same window twice", async () => {
	const api = await import("../src/analysis/sequence-windows.mts").catch(
		() => null,
	);
	assert(api);
	const page = { book: "b", url: "u", page: 1, text: "猫 猫 猫。犬と猫\n\n猫" };
	const windows: string[][] = [];
	const positions: number[][] = [];
	const analysis = api.sequenceWindows(
		[page, { ...page, page: 2, text: "猫" }],
		"surface",
		"猫",
		2,
		(_p, terms, words) => {
			windows.push(terms);
			positions.push(words.map((w) => w.start));
		},
	);
	assert.equal(analysis.analyzer, "Lindera");
	assert.deepEqual(windows, [
		["猫", "猫"],
		["猫", "猫"],
		["と", "猫"],
	]);
	assert.deepEqual(positions, [
		[0, 2],
		[2, 4],
		[7, 8],
	]);
	const count = (field: "surface" | "lemma") => {
		let n = 0;
		api.sequenceWindows(
			[{ ...page, text: "猫 QZX 猫" }],
			field,
			"猫",
			2,
			() => {
				n++;
			},
		);
		return n;
	};
	assert.equal(count("lemma"), 0);
	assert.equal(count("surface"), 2);
});
