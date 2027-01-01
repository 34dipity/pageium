import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("opens every citation of a digit group through the same command", async () => {
	const id = "f".repeat(64);
	const source = {
		base: "x/",
		books: async () => [{ id, title: "book", folder: "" }],
		text: async () => ({
			pages: ["校正後", "か01な。島01道。島１道", "島\n０1道"],
			citations: [8, 9, 12],
			originals: { 1: "島01道。島01町" },
		}),
	};
	const run = async (args: object) => {
		const r = await execute(
			"digit_contexts",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	};
	assert.deepEqual(
		await run({}),
		await run({
			neighbors: "hiragana",
			view: "groups",
			source: "current",
			layout: "inline",
		}),
	);
	const args = {
		neighbors: "other",
		digits: "01",
		source: "original",
		layout: "all",
		take: 1,
	};
	const r = await run(args);
	assert.deepEqual([r.total, r.occurrences, r.pages, r.next], [2, 4, 3, 1]);
	const { left, right, digits, pattern, count, pages, sample } = r.items[0];
	const hits = { ...args, view: "hits", left, right, digits, take: 2 };
	const detail = await run(hits);
	assert.deepEqual(
		[detail.total, detail.pages, detail.next],
		[count, pages, 2],
	);
	const {
		pattern: p,
		left: l,
		right: b,
		digits: d,
		...first
	} = detail.items[0];
	assert.deepEqual([p, l, b, d, first], [pattern, left, right, digits, sample]);
	const end = await run({ ...hits, skip: 2 });
	assert.equal(end.next, null);
	assert.equal(end.items[0].record, "x/pages/12");
	assert.equal(end.items[0].match, "０1");
	assert.equal((await run({ ...hits, from: 2, through: 2 })).total, 1);
	for (const bad of [
		{ neighbors: "kana" },
		{ view: "hit" },
		{ source: null },
		{ left: "道町" },
		{ right: "1" },
		{ right: "⼭" },
		{ left: "" },
	]) {
		const r = await execute(
			"digit_contexts",
			bad,
			{ ...source, books: async () => assert.fail("unexpected request") },
			new AbortController().signal,
		);
		assert(!r.ok);
		assert.match(r.text, /arguments/);
	}
});
