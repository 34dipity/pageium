import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("rejects conflicting field selections before opening a book", async () => {
	const name = "table_patterns";
	const book = "a".repeat(64);
	const args = { book, from: 1, through: 64, width: 2, columns: [2, 1] };
	let reads = 0;
	const data = {
		base: "x/",
		books: async () => {
			reads++;
			return [];
		},
		text: async () => ({ pages: [] }),
	};
	for (const bad of [
		{ columns: [1, 1] },
		{ columns: [3] },
		{ width: 1 },
		{ through: 65 },
		{ from: 65 },
		{ values: ["x"] },
		{ values: ["", "　"] },
		{ view: "groups", values: ["", ""] },
		{ values: ["", "\n"] },
	]) {
		const r = await execute(
			name,
			{ ...args, ...bad },
			data,
			new AbortController().signal,
		);
		assert.deepEqual(r, { ok: false, text: "Check the tool arguments." });
	}
	assert.equal(reads, 0);
});

test("limits scans across pages and validates every batch call before reading", async () => {
	const name = "table_patterns",
		book = "d".repeat(64);
	const signal = new AbortController().signal;
	const args = { book, from: 1, through: 64, width: 2, columns: [1, 2] };
	let reads = 0;
	const page = Array(128).fill("　").join("\n");
	const pages = Array<string>(64).fill(page);
	const data = {
		base: "x/",
		books: async () => {
			reads++;
			return [{ id: book, title: "A", folder: "" }];
		},
		text: async () => ({ pages }),
	};
	const call = (extra: object = {}) =>
		execute(name, { ...args, ...extra }, data, signal);
	const valid = { tool: name, arguments: args };
	for (const bad of [
		{ columns: new Array(2) },
		{ columns: [0] },
		{ columns: [] },
		{ columns: [1.5] },
		{ columns: [1, 2, 3, 4, 5], width: 5 },
		{ width: 129 },
		{ values: new Array(2) },
		{ values: ["a", null] },
		{ values: ["a", "b".repeat(129)] },
		{ values: ["a", "𠮷".repeat(65)] },
		{ values: ["\udc01", "a"] },
		{ values: ["a", "b"], view: "excluded" },
		{ values: ["x|", "y"], separator: "pipe" },
		{ columns: [2], values: [] },
		{ from: 0 },
		{ separator: "invalid" },
		{ comma: "standard" },
	]) {
		const invalid = { tool: name, arguments: { ...args, ...bad } };
		const r = await execute(
			"analyze_batch",
			{ calls: [valid, invalid] },
			data,
			signal,
		);
		assert.deepEqual(r, { ok: false, text: "Check the tool arguments." });
	}
	assert.equal(reads, 0);
	const r = await call();
	assert(r.ok, r.text);
	const all = JSON.parse(r.text);
	assert.deepEqual(
		[all.total, all.rows, all.items[0].count, all.items[0].values],
		[1, 8192, 8192, ["", ""]],
	);
	assert.equal(all.pages.length, 64);
	pages[63] = page.concat("\nx　y");
	const overflow = await call();
	assert(!overflow.ok);
	assert.match(overflow.text, /8,192/);
	const missing = await call({ from: 65, through: 65 });
	assert(!missing.ok);
	assert.match(missing.text, /page has no/);
	const originals = await call({ source: "original" });
	assert(!originals.ok);
	assert.match(originals.text, /imported/);
});
