import assert from "node:assert/strict";
import { test } from "node:test";

test("counts each substitution by page and occurrence without merging alternatives", async () => {
	const api = await import("../src/analysis/revision-patterns.mts").catch(
		() => null,
	);
	assert(api);
	const page = {
		book: "b",
		page: 1,
		url: "u",
		original: "日11海11朝",
		text: "日に海に朝",
	};
	const pages = [
		page,
		{ ...page, book: "c", original: "上11", text: "上に" },
		{ ...page, page: 2, text: "日ー海ー朝" },
		{ ...page, page: 3, original: "文", text: "文末" },
		{ ...page, page: 4, original: "", text: "星".repeat(33) },
		{ ...page, page: 5, original: "", text: "光".repeat(200) },
	];
	const all = api.revisionPatterns(pages, undefined, 0, 1);
	assert.deepEqual(
		[all.total, all.occurrences, all.long, all.coarse, all.next],
		[3, 6, 1, 1, 1],
	);
	const forms = api.revisionPatterns(pages, "11", 0, 4);
	assert.equal(forms.occurrences, 5);
	assert.deepEqual(
		forms.items.map((r) => [
			r.sample.original.match,
			r.sample.current.match,
			r.pages,
			r.count,
			r.alternatives,
		]),
		[
			["11", "に", 2, 3, 2],
			["11", "ー", 1, 2, 2],
		],
	);
	const inserted = api.revisionPatterns(pages, "", 0, 1);
	assert.equal(inserted.items[0]?.sample.current.match, "末");
	assert.equal(api.revisionPatterns(pages, "11", 1, 1).next, null);
});

test("limits both sides of a short change by Unicode code points", async () => {
	const { revisionPatterns } = await import(
		"../src/analysis/revision-patterns.mts"
	);
	const input = "𠮷".repeat(32),
		output = "𠮶".repeat(32);
	const p = { text: output, original: input, book: "b", page: 1, url: "u" };
	const r = revisionPatterns(
		[
			p,
			{ ...p, page: 2, text: `${output}a` },
			{ ...p, page: 3, original: `${input}a` },
		],
		input,
		0,
		1,
	);
	assert.equal(r.items[0]?.sample.current.match, output);
	assert.deepEqual([r.total, r.occurrences, r.long], [1, 1, 2]);
});
