import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const book = "1".repeat(64);
const long = "𠮷".repeat(21);
const repeated = "　A　0";
const current = [long, "", "", repeated, repeated].join("\n");
const original = [long, "", "0", repeated, "　Ａ　0"].join("\r\n");
const source = {
	base: "https://host/",
	books: async () => [{ id: book, title: "T", folder: "" }],
	text: async () => ({
		pages: [current, "未校正"],
		originals: { 1: original },
	}),
};
const signal = new AbortController().signal;
const range = { page: 1, first: 1, last: 5 };
const read = (args: object) =>
	execute(
		"table_overlap",
		{
			book,
			ranges: [range],
			compare: [range],
			width: 3,
			compareSource: "original",
			...args,
		},
		source,
		signal,
	);
test("compares original and current text and leaves long and missing fields unknown", async () => {
	const items = [];
	const hash = (text: string) =>
		createHash("sha256").update(text).digest("hex");
	for (let skip = 0; skip < 15; skip += 2) {
		const result = await read({ view: "all", skip, take: 2 });
		assert(result.ok, result.text);
		const x = JSON.parse(result.text);
		assert.deepEqual(
			[x.total, x.unknown, x.different, x.equal, x.equalBlank],
			[15, 7, 2, 6, 3],
		);
		assert.deepEqual(
			[x.pages[0].digest, x.comparePages[0].digest],
			[hash(current), hash(original)],
		);
		assert.equal(x.next, skip === 14 ? null : skip + 2);
		items.push(...x.items);
	}
	assert.equal(items[0].left.kind, "long");
	assert.equal(items[0].left.text, null);
	assert.equal(items[1].right.kind, "missing");
	assert.equal(items[6].right.text, "0");
	assert.equal(items[6].left.kind, "blank");
	assert.equal(items[13].left.text, "A");
	assert.equal(items[13].right.text, "Ａ");
	for (const pair of items) {
		for (const [which, text] of [
			["left", current],
			["right", original],
		] as const) {
			const c = pair[which];
			if (c.kind === "missing") assert.equal(c.start, null);
			else assert.equal(text.slice(c.start, c.end), c.text ?? long);
		}
	}
});
test("defaults to the chosen reading on both sides and requires every selected line", async () => {
	const result = await read({ source: "original" });
	assert(result.ok, result.text);
	const x = JSON.parse(result.text);
	assert.equal(x.total, 7);
	const input = {
		source: "original",
		book,
		ranges: [range],
		compare: [range],
		width: 3,
	};

	const same = await execute("table_overlap", input, source, signal);
	assert.deepEqual(same, result);
	const unavailable = await read({ compare: [{ ...range, page: 2 }] });
	assert(!unavailable.ok);
	assert.match(unavailable.text, /no separate imported reading/u);
	const missing = await read({ compare: [{ ...range, first: 2, last: 6 }] });
	assert(!missing.ok);
	assert.equal(missing.text, "Check the tool arguments.");
});
