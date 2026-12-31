import assert from "node:assert/strict";
import { test } from "node:test";

test("compares printed sums and row counts for each exact table key", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "table_groups";
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	const book = "7".repeat(64);
	const pages = ["01　0.3\n01　０.７\n1　２\n3　0\n4　－", "北01\n北1\n北5"];
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "T", folder: "" }],
		text: async () => ({ pages, citations: [3, 4] }),
	};
	const table = {
		ranges: [{ page: 1, first: 1, last: 5 }],
		keyColumn: 1,
		valueColumn: 2,
	};
	const compare = {
		ranges: [{ page: 2, first: 1, last: 3 }],
		keyColumn: 1,
		prefix: "北",
	};
	const run = async (args: object) => {
		const r = await execute(
			name,
			{ book, table, compare, ...args },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	};
	const x = await run({});
	assert.equal(x.total, 5);
	assert.deepEqual(
		[
			x.table.rows,
			x.table.groups,
			x.table.unreadable,
			x.table.value,
			x.compare.value,
		],
		[5, 4, 1, null, "3"],
	);
	const [a, b, c, d, e] = x.items;
	assert.deepEqual(
		[a.key, a.left.count, a.left.value, a.right.value, a.difference],
		["01", 2, "1", "1", "0"],
	);
	assert.deepEqual(
		[b.key, b.difference, c.right, d.left.unreadable, e.left],
		["1", "1", null, 1, null],
	);
	assert.deepEqual(
		[c.difference, d.difference, e.difference],
		[null, null, null],
	);
	assert.deepEqual(a.left.first, { page: 1, line: 1 });
	assert.equal(x.table.pages[0].record, "https://host/pages/3");
	const y = await run({ view: "different", absent: "zero", take: 1 });
	assert.equal(y.next, 1);
	assert.deepEqual([y.total, y.items[0].key], [2, "1"]);
	const z = await run({ view: "different", absent: "zero", skip: y.next });
	assert.equal(z.items[0].difference, "-1");
	assert.equal(z.items[0].left, null);
	assert.equal(z.next, null);
});
