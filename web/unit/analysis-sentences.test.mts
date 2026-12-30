import assert from "node:assert/strict";
import { test } from "node:test";

test("groups lexical words by sentence with offsets on the source page", async () => {
	const api = await import("../src/analysis/sentences.mts").catch(() => null);
	assert(api);
	const { withDictionary, analyze } = await import(
		"../src/analysis/morphology.mts"
	);
	const text = "海と\n山。猫\r\n\r\n犬？船と鳥";
	const words = withDictionary((t) => analyze(t, text));
	assert.deepEqual(
		Array.from(api.sentences(text, words), (row) =>
			row.map((w) => text.slice(w.start, w.end)).join(""),
		),
		["海と山", "猫", "犬", "船と鳥"],
	);
});
