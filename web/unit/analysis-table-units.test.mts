import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("keeps printed units in citations and uses them in every numeric table query", async () => {
	const book = "c".repeat(64);
	const text =
		"𠮷　一・二％　△〇・二％　１％\r\n乙　１.２％　−〇.二％　1％\n丙　1％　2％　3%\n丁　１％　2　3％";
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "A", folder: "" }],
		text: async () => ({ pages: [text] }),
	};
	const options = { suffix: "％", middleDot: "decimal", negativeMark: "△" };
	async function run(tool: string, args: object) {
		const r = await execute(
			tool,
			{ book, ...options, ...args },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		const data = JSON.parse(r.text);
		assert.equal(data.suffix, "％");
		assert.equal(data.middleDot, "decimal");
		return data;
	}
	const page = 1,
		columns = [2, 3, 4],
		ranges = [{ page, first: 1, last: 2 }];
	const preview = await run("table_rows", { page });
	const cell = preview.rows[0].cells[1];
	assert.equal(text.slice(cell.start, cell.end), "一・二％");
	assert.equal(cell.value, "1.2");
	assert.equal(preview.rows[2].cells[3].kind, "invalid");
	const sums = await run("table_totals", {
		page,
		lines: [1, 2, 3, 4],
		columns,
		blanks: "zero",
	});
	assert.deepEqual(
		sums.series.map((s: { status: string }) => s.status),
		["balanced", "balanced", "incomplete", "incomplete"],
	);
	const summary = await run("table_summary", { ranges, axis: "rows", columns });
	assert.equal(summary.items[0].sum, "1");
	assert.equal(summary.different + summary.incomplete, 0);
	const differences = await run("table_overlap", {
		ranges: [{ page, first: 1, last: 1 }],
		compare: [{ page, first: 2, last: 2 }],
		width: 4,
	});
	assert.equal(differences.different, 4);
	assert.equal(
		differences.items[1].left.value,
		differences.items[1].right.value,
	);
	const table = { keyColumn: 2, valueColumn: 3, ranges };
	const groups = await run("table_groups", { table, compare: table });
	assert.equal(groups.total, 2);
	assert.equal(groups.table.value, "-0.4");
	const entries = await run("table_entries", { table, key: "一・二％" });
	assert.equal(entries.total, 1);
	assert.equal(entries.items[0].valueCell.text, "△〇・二％");
	assert.equal(entries.items[0].value, "-0.2");
});
