import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("compares totals on the following page with the selected columns", async () => {
	const book = "3".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "book", folder: "" }],
		text: async () => ({
			pages: ["南　一、二三四　五\n北　三　４", "計　一、二三七　六"],
			citations: [8, 10],
		}),
	};
	const response = await execute(
		"table_totals",
		{
			book,
			page: 1,
			lines: [1, 2],
			nextLines: [1],
			columns: [2, 3],
			axis: "columns",
			comma: "thousands",
		},
		source,
		new AbortController().signal,
	);
	assert(response.ok, response.text);
	const { pages, series } = JSON.parse(response.text);
	assert.equal(pages[1].record, "https://host/pages/10");
	assert.equal(series[0].sum, "1237");
	assert.equal(series[0].status, "balanced");
	assert.equal(series[1].difference, "3");
	const total = series[1].cells[2];
	assert.deepEqual(
		[total.page, total.line, total.column, total.text],
		[2, 1, 3, "六"],
	);
});

test("pairs each column with its printed total after shorter headings", async () => {
	const book = "a".repeat(64),
		body = ["甲　朝　1　4\n乙　夕　２　０\n計　三　四", "計　三　四"];
	let calls = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			calls++;
			return [{ id: book, title: "A", folder: "" }];
		},
		text: async () => ({ pages: body }),
	};
	const run = (options: object) =>
		execute(
			"table_totals",
			{
				book,
				page: 1,
				axis: "columns",
				columns: [4, 3],
				totalColumns: [3, 2],
				lines: [1, 2, 3],
				...options,
			},
			source,
			new AbortController().signal,
		);
	for (const bad of [
		{ axis: "rows" },
		{ totalColumns: [2] },
		{ totalColumns: [1, 1] },
		{ totalColumns: [2, "1"] },
	])
		assert.match((await run(bad)).text, /arguments/);
	assert.equal(calls, 0);
	for (const args of [{}, { lines: [1, 2], nextLines: [1] }]) {
		const r = await run(args);
		assert(r.ok, r.text);
		const { series } = JSON.parse(r.text);
		assert.equal(series[0].status, "balanced");
		assert.equal(series[0].cells[2].column, 3);
		assert.equal(series[1].status, "balanced");
		assert.equal(series[1].cells[2].column, 2);
		assert.equal(series[1].cells[1].column, 3);
	}
});

test("sums every selected amount when a table has no printed total", async () => {
	const book = "a".repeat(64),
		source = {
			base: "https://host/",
			books: async () => [{ id: book, title: "A", folder: "" }],
			text: async () => ({ pages: ["a　1　2　３\nb　－　2　４\nc　1　3"] }),
		};
	const run = (args: object) =>
		execute(
			"table_totals",
			{
				book,
				page: 1,
				lines: [1, 2, 3],
				columns: [2, 3, 4],
				total: "none",
				...args,
			},
			source,
			new AbortController().signal,
		);
	const r = await run({ blanks: "zero" });
	assert(r.ok, r.text);
	const { series, total } = JSON.parse(r.text);
	assert.equal(total, "none");
	const [a, b, c] = series;
	assert.deepEqual(
		[a.sum, a.status, a.difference, a.printed],
		["6", "summed", null, null],
	);
	assert.equal(b.sum, "6");
	assert(b.cells[0].assumedZero);
	assert.equal(c.status, "incomplete");
	assert.equal(c.sum, null);
	const col = await run({ axis: "columns", columns: [2] });
	assert(col.ok, col.text);
	assert.equal(JSON.parse(col.text).series[0].status, "incomplete");
	assert(!(await run({ axis: "columns", totalColumns: [2, 3, 4] })).ok);
});
