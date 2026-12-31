import assert from "node:assert/strict";
import { test } from "node:test";

test("traces selected rows past repeated table headings across pages", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "table_entries";
	assert(
		definitions.some((d) => d.name === name && d.annotations.readOnlyHint),
	);
	const book = "e".repeat(64);
	const data = ["表\r\n 北01 　２\n見出し\r北01　2.3", "北02　－\u2028南02　4"];
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "A", folder: "" }],
		text: async () => ({ pages: data, citations: [7, 8] }),
	};
	const table = {
		keyColumn: 1,
		valueColumn: 2,
		prefix: "北",
		ranges: [
			{ page: 1, first: 2, last: 2 },
			{ page: 1, first: 4, last: 4 },
			{ page: 2, first: 1, last: 2 },
		],
	};
	const run = async (args: object) => {
		const r = await execute(
			name,
			{ book, table, ...args },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	};
	const x = await run({ key: "01", take: 1 });
	assert.deepEqual([x.total, x.next, x.pages.length], [2, 1, 2]);
	assert.equal(x.pages[1].record, "https://host/pages/8");
	const row = x.items[0];
	assert.deepEqual([row.key, row.line, row.page, row.value], ["01", 2, 1, "2"]);
	assert.equal(data[0]?.slice(row.keyCell.start, row.keyCell.end), " 北01 ");
	const y = await run({ key: "01", skip: x.next });
	assert.equal(y.items[0].line, 4);
	assert.equal(y.items[0].value, "2.3");
	assert.equal(y.next, null);
	const z = await run({ issue: "key" });
	assert.equal(z.total, 1);
	assert.equal(z.items[0].keyIssue, "prefix");
	assert.equal((await run({ issue: "value" })).items[0].valueCell.kind, "dash");
});
