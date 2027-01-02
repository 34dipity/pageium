import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("validates line requests before reading and pages tied results in selection order", async () => {
	const heads = Array.from("甲乙丙丁戊己庚辛壬癸子丑");
	const lines = heads.map(
		(h, i) => `${h}一二三四五六七八${String.fromCharCode(i + 97)}`,
	);
	const passage = lines.join("\r\n");
	const proof = lines
		.map((s, i) => `${s.at(-1)}${heads[(i + 2) % 12]}`.repeat(2))
		.join("\n");
	const a = "1".repeat(64),
		b = "2".repeat(64),
		tool = "line_order_candidates";
	let opens = 0;
	const books = async () => {
		opens++;
		return [a, b].map((id) => ({ id, title: "Volume", folder: "" }));
	};
	const source = {
		base: "https://host/",
		books,
		text: async (id: string) => ({
			pages: [passage, proof],
			...(id === b ? { citations: [41, 42] } : {}),
		}),
	};
	const signal = new AbortController().signal;
	const call = (args: object) => ({ tool, arguments: args });
	const run = (...args: object[]) =>
		execute("analyze_batch", { calls: args.map(call) }, source, signal);
	for (const args of [
		{ minLength: 1 },
		{ minLength: 121 },
		{ source: "unreviewed" },
		{ minScore: 257 },
		{ minScore: -1 },
		{ minScore: 0.5 },
		{ through: 0 },
		{ from: 5, through: 4 },
		{ write: true },
	]) {
		assert.deepEqual(await run({}, args), {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert.equal(opens, 0);
	const r = await run(
		{ take: 1 },
		{ take: 1, skip: 1 },
		{ books: [b, a] },
		{ books: [a], through: 1 },
		{ from: 2 },
	);
	assert(r.ok, r.text);
	const [first, last, both, solo, filtered] = JSON.parse(r.text).results.map(
		(v: { result: object }) => v.result,
	);
	assert.equal(first.next, 1);
	assert.equal(last.next, null);
	assert.deepEqual(both.items, [...last.items, ...first.items]);
	assert.equal(first.items[0].book, a);
	assert.equal(first.items[0].record, undefined);
	assert.equal(last.items[0].record, "https://host/pages/41");
	assert.equal(last.items[0].url, `https://host/#book=${b}&folder=&page=1`);
	assert.equal(solo.total, 0);
	assert.equal(filtered.total, 0);
	assert.equal(filtered.coverage.selected, 2);
});
