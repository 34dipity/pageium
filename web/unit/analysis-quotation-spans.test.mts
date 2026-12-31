import assert from "node:assert/strict";
import { test } from "node:test";

test("cites both readings of a quotation with a selected page range", async () => {
	const api = await import("../src/analysis/quotation-spans.mts").catch(
		() => null,
	);
	assert(api);
	const pages = [
		{ book: "b", url: "u", page: 1, text: "𠮷「風『雨』" },
		{
			book: "b",
			url: "v",
			record: "r",
			page: 2,
			text: "水」｢音｣",
			original: "「水」｢音』",
		},
	];
	const options = { source: "current", kind: "all", skip: 1, take: 1 } as const;
	const first = api.quotationSpans(pages, options);
	assert.equal(first.counts.paired, 3);
	assert.equal(first.counts.crossing, 1);
	assert.deepEqual([first.total, first.next], [3, 2]);
	const item = first.items[0];
	assert(item);
	assert.equal(item.opening?.start, 2);

	assert.equal(item.closing?.match, "」");
	assert.equal(item.closing?.end, 2);
	assert.equal(item.closing?.record, "r");
	assert.equal(item.pages, 2);
	const range = api.quotationSpans(pages.slice(1), {
		...options,
		kind: "close",
		skip: 0,
	});
	assert.equal(range.items[0]?.boundary, "edge");
	assert.equal(range.items[0]?.opening, null);
	const original = api.quotationSpans(pages, {
		source: "original",
		kind: "mismatch",
		skip: 0,
		take: 2,
	});
	assert.equal(original.counts.open, 1);
	assert.equal(original.counts.crossing, 0);
	assert.equal(original.total, 1);
	assert.equal(original.next, null);
	assert.equal(original.items[0]?.expected, "｣");
	assert.equal(original.items[0]?.closing?.match, "』");
	assert.equal(original.items[0]?.closing?.source, "original");
	assert.equal(pages[1]?.text, "水」｢音｣");
});
