import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("uses the selected conventions in every table tool", async () => {
	const book = "a".repeat(64);
	const text = "十　十　△3　七\n一〇　一〇　−３　7";
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "A", folder: "" }],
		text: async () => ({ pages: [text] }),
	};
	const options = { kanji: "units", negativeMark: "△" };
	async function run(tool: string, args: object) {
		const response = await execute(
			tool,
			{ book, ...options, ...args },
			source,
			new AbortController().signal,
		);
		assert(response.ok, response.text);
		const data = JSON.parse(response.text);
		assert.equal(data.kanji, options.kanji);
		assert.equal(data.negativeMark, options.negativeMark);
		return data;
	}
	const a = await run("table_rows", { page: 1 });
	const field = a.rows[0].cells[2];
	assert.equal(text.slice(field.start, field.end), "△3");
	assert.equal(field.value, "-3");
	const columns = [2, 3, 4];
	const totals = await run("table_totals", { page: 1, lines: [1], columns });
	assert.equal(totals.series[0].status, "balanced");
	const ranges = [{ page: 1, first: 1, last: 2 }];
	const summary = await run("table_summary", { ranges, axis: "rows", columns });
	assert.equal(summary.items[0].sum, "7");
	assert.equal(summary.different + summary.incomplete, 0);
	const pair = await run("table_overlap", {
		ranges: [{ page: 1, first: 1, last: 1 }],
		compare: [{ page: 1, first: 2, last: 2 }],
		width: 4,
	});
	assert.equal(pair.different, 4);
	assert.equal(pair.items[1].left.value, "10");
	assert.equal(pair.items[1].right.value, "10");
	const table = { keyColumn: 1, valueColumn: 3, ranges };
	const groups = await run("table_groups", { table, compare: table });
	assert.equal(groups.total, 2);
	assert.equal(groups.table.value, "-6");
	assert.equal(groups.compare.value, "-6");
	assert.equal(groups.items[0].difference, "0");
	const entries = await run("table_entries", { table, key: "十" });
	assert.equal(entries.total, 1);
	assert.equal(entries.items[0].valueCell.text, "△3");
	assert.equal(entries.items[0].value, "-3");
});
