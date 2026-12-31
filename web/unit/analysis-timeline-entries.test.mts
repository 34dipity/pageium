import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const book = "a".repeat(64);
const year = "二〇〇〇年",
	section = "月日　地域";
const row = "２・２９　朝の便";
const text = [year, section, row, "二・　船便", row, "4・31　夕刊"].join("\n");
const source = {
	base: "https://host/",
	books: async () => [{ id: book, title: "sample", folder: "" }],
	text: async () => ({
		pages: [text, row, [year, section, "4～5　期間"].join("\n")],
		citations: [40, 41, 42],
		originals: { 1: text.replaceAll(row, "□・□　記事") },
	}),
};
async function read(args: object) {
	const r = await execute(
		"timeline_entries",
		args,
		source,
		new AbortController().signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}

test("returns chronology rows in page order with their selected reading", async () => {
	const a = await read({ take: 2 });
	assert.equal(a.total, 5);
	assert.equal(a.pages, 2);
	assert.equal(a.next, 2);
	const [first, month] = a.items;
	assert.equal(first.record, "https://host/pages/40");
	assert.equal(first.source, "current");
	assert.equal(first.match, row);
	assert.equal(first.heading.match, year);
	assert.equal(first.section.match, section);
	assert.equal(month.kind, "month");
	const b = await read({ skip: a.next, take: 3 });
	assert.equal(b.next, null);
	assert.equal(b.items[0].start, text.lastIndexOf(row));
	assert.equal(b.items[1].kind, "invalid");
	const original = await read({ source: "original" });
	assert.equal(original.items[0].kind, "unclear");
	assert.equal(original.items[0].source, "original");
	assert.equal(original.items.at(-1).source, "current");
	assert.equal(original.items.at(-1).kind, "range");
	assert.equal((await read({ from: 2, through: 2 })).total, 0);
});
