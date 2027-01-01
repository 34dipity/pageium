import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("paginates examples beside a comma across original and current pages", async () => {
	const args = {
		reading: "一",
		left: "が",
		right: "、",
		boundary: "punctuation",
		source: "original",
		take: 1,
		skip: 1,
	};
	const source = {
		base: "x/",
		books: async () => [{ id: "4".repeat(64), title: "sample", folder: "" }],
		text: async () => ({
			pages: ["修正", "月が一、", "月が一。"],
			originals: { 1: "か\u3099一、" },
		}),
	};
	const res = await execute(
		"reading_examples",
		args,
		source,
		new AbortController().signal,
	);
	assert(res.ok, res.text);
	const { items, total, pages, next } = JSON.parse(res.text);
	assert.deepEqual([total, pages, next, items[0].page], [2, 2, null, 2]);
});

test("traces the exact mark and preserves original offsets for each form", async () => {
	const original = "☀️月か\u3099一\r\n、日。月が、日";
	const source = {
		base: "x/",
		books: async () => [{ id: "4".repeat(64), title: "sample", folder: "" }],
		text: async () => ({
			pages: [
				"月が、日",
				"月が、一日。月が、日。月が、日",
				"月がと、日。月が。日",
				"月が一、日。元）一二日",
				"元）二日",
			],
			originals: { 1: original },
			citations: [1, 2, 3, 4, 5],
		}),
	};
	const common = {
		reading: "一",
		boundary: "punctuation",
		layout: "all",
		source: "original",
	};
	const args = { ...common, left: "月が", right: "、日" };
	const run = async (tool: string, fields: object) => {
		const res = await execute(
			tool,
			fields,
			source,
			new AbortController().signal,
		);
		assert(res.ok, res.text);
		return JSON.parse(res.text);
	};
	const trace = (fields: object = {}) =>
		run("reading_examples", { ...args, ...fields });
	const observed = await trace({ take: 1 });
	assert.deepEqual([observed.total, observed.pages, observed.next], [2, 2, 1]);
	const sample = observed.items[0];
	assert.equal(original.slice(sample.from, sample.to), "月か\u3099一\r\n、日");
	assert.equal(original.slice(sample.start, sample.end), "一");
	assert.equal(sample.source, "original");
	assert.equal((await trace({ skip: 1 })).items[0].page, 4);
	assert.equal(
		(await trace({ layout: "wrapped", source: "current" })).total,
		0,
	);
	const empty = await trace({ alternative: "" });
	assert.deepEqual([empty.total, empty.pages], [2, 1]);
	assert(
		empty.items.every(
			(item: { start: number; end: number }) => item.start === item.end,
		),
	);
	assert.equal((await trace({ alternative: "", evidence: "all" })).total, 3);
	const groups = await run("reading_alternatives", {
		...common,
		minPages: 1,
		gap: 1,
	});
	assert.equal(groups.total, 3);
	for (const { left, right, observed, alternative } of groups.items) {
		for (const row of [observed, alternative]) {
			const hits = await trace({
				left,
				right,
				...(row === observed ? {} : { alternative: row.form }),
			});
			assert.deepEqual(
				[hits.total, hits.pages, hits.items[0]],
				[row.count, row.pages, row.sample],
			);
		}
	}
	for (const fields of [
		{ boundary: "letters" },
		{ boundary: "unknown" },
		{ left: "月。" },
		{ left: "。月" },
		{ left: "月本", right: "日、" },
		{ right: "日月" },
		{ left: "3が" },
		{ left: "月が海" },
		{ left: "山川空月が", right: "、日川山空" },
		{ right: "、\uFE00日" },
		{ right: "、？" },
		{ right: "、\n" },
		{ alternative: "、" },
		{ alternative: "一" },
		{ alternative: "海山港丘川" },
		{ left: "", right: "" },
	]) {
		const rejected = await execute(
			"reading_examples",
			{ ...args, ...fields },
			{ ...source, books: async () => assert.fail("unexpected read") },
			new AbortController().signal,
		);
		assert(!rejected.ok);
		assert.match(rejected.text, /arguments/);
	}
});
