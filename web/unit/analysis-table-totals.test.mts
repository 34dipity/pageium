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
