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
