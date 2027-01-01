import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("validates units before loading a batch and applies blank rules to complete fields", async () => {
	const book = "b".repeat(64),
		signal = new AbortController().signal;
	const args = {
		book,
		page: 1,
		lines: [1, 2, 3, 4, 5],
		columns: [1, 2, 3],
		blanks: "zero",
		suffix: "人",
	};
	const tool = "table_totals";
	const valid = { tool, arguments: args };
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			reads++;
			return [{ id: book, title: "B", folder: "" }];
		},
		text: async () => ({
			pages: [
				"二人　-　２人\n二人　　2人\n二人　-人　2人\n二人　人　2人\n二人　2人　四",
			],
		}),
	};
	for (const bad of [
		{ suffix: null },
		{ suffix: "" },
		{ suffix: 5 },
		{ suffix: "万" },
		{ suffix: " 人" },
		{ suffix: "一" },
		{ suffix: "人名" },
		{ middleDot: "thousands" },
		{ middleDot: true },
	]) {
		const invalid = { tool, arguments: { ...args, ...bad } };
		const response = await execute(
			"analyze_batch",
			{ calls: [valid, invalid] },
			source,
			signal,
		);
		assert.deepEqual(response, {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert.equal(reads, 0);
	const result = await execute(tool, args, source, signal);
	assert(result.ok, result.text);
	const { series } = JSON.parse(result.text);
	assert.deepEqual(
		series.map((s: { status: string }) => s.status),
		["balanced", "balanced", "incomplete", "incomplete", "incomplete"],
	);
	assert.equal(series[2].cells[1].assumedZero, false);
	assert.equal(series[3].cells[1].assumedZero, false);
	const unchanged = await execute(
		"table_rows",
		{ book, page: 1 },
		source,
		signal,
	);
	assert(unchanged.ok, unchanged.text);
	const data = JSON.parse(unchanged.text);
	assert(!("suffix" in data || "middleDot" in data));
	assert.equal(data.rows[0].cells[0].kind, "invalid");
	assert.equal(data.rows[4].cells[2].value, "4");
});
