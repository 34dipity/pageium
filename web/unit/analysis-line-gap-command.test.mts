import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("validates requests and returns each short line once in source order", async () => {
	const a = "a".repeat(64),
		b = "b".repeat(64);
	const full = "風".repeat(12);
	const gap = "風。 月";
	const page = full.concat("\r").repeat(12).concat([gap, full, gap].join("\n"));
	const tool = "line_gap_candidates";
	let opened = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			opened++;
			return [a, b].map((id) => ({ id, title: "Sky", folder: "" }));
		},
		text: async () => ({ pages: ["", page] }),
	};
	const signal = new AbortController().signal;
	function run(...requests: object[]) {
		const calls = requests.map((args) => ({ tool, arguments: args }));
		return execute("analyze_batch", { calls }, source, signal);
	}
	for (const bad of [
		{ minShortfall: 0 },
		{ minShortfall: 3.5 },
		{ minShortfall: 78 },
		{ source: "alternate" },
		{ through: 1, from: 2 },
		{ write: true },
	]) {
		assert.deepEqual(await run({}, bad), {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert.equal(opened, 0);
	const result = await run(
		{ take: 3 },
		{ skip: 3 },
		{ books: [b, a] },
		{ books: [b], from: 2 },
		{ through: 1 },
	);
	assert(result.ok, result.text);
	const [first, last, both, solo, empty] = JSON.parse(result.text).results.map(
		(r: { result: object }) => r.result,
	);
	assert.equal(first.total, 4);
	assert.equal(first.next, 3);
	assert.equal(last.next, null);
	assert.deepEqual(both.items, [...solo.items, ...first.items.slice(0, 2)]);
	assert.deepEqual(last.items, [both.items[1]]);
	assert.equal(both.items[0].book, b);
	assert.equal(both.items[0].line, 13);
	assert.equal(both.items[1].line, 15);
	assert.equal(solo.coverage.selected, 1);
	assert.equal(empty.total, 0);
});
