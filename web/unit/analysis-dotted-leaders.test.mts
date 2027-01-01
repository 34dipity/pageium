import assert from "node:assert/strict";
import { test } from "node:test";
import { characterRuns } from "../src/analysis/character-runs.mts";

test("dotted leaders need a label and printed numbers on the same line", () => {
	const run = (
		text: string,
		layout: "leader" | "other",
		kind: "repeated" | "mixed" = "mixed",
		characters?: string,
	) => {
		const filter = { kind, min: 2, characters, layout };
		return Array.from(characterRuns(text, filter), ({ start, end }) =>
			text.slice(start, end),
		);
	};
	const text =
		"𠮷野...５１\t\r\n（A）……・3, 41–52\n見出し‥．…　七三、八一\u2028コピー．．．２〜４\u2029字･⋯·\t12-13\r雪・・・22";
	assert.deepEqual(run(text, "leader"), [
		"...５１",
		"）……・3,",
		"‥．…",
		"ー．．．２〜４",
		"･⋯·",
		"・・・22",
	]);
	assert.deepEqual(run(text, "leader", "repeated"), [
		"...",
		"．．．",
		"・・・",
	]);
	assert.deepEqual(run(text, "leader", "mixed", "…．‥"), ["‥．…", "．．．"]);
	assert.deepEqual(run("Index...112", "other", "repeated"), ["11"]);
	for (const line of [
		"1 ... 23",
		"目次..1",
		"目次.....",
		"目次...1　続き",
		"目次...1.2",
		"目次...12345",
		"目次...1,",
		"目次...一2",
		"目次...1....2",
		"目次...　五十",
		"目次...   1 2",
		"目次0000",
	])
		assert.deepEqual(run(line, "leader"), [], line);
	for (const mark of ["\n", "\r", "\r\n", "\u2028", "\u2029"]) {
		assert.deepEqual(run(`語${mark}...7`, "leader"), []);
		assert.deepEqual(run(`語...${mark}7`, "leader"), []);
	}
});
