import assert from "node:assert/strict";
import { test } from "node:test";

test("compares repeated fields by position without folding digits or inventing missing cells", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "table_overlap";
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	const book = "e".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, folder: "", title: "T" }],
		text: async () => ({
			pages: ["x|01||𠮷\r\ny|零|5", "1||𠮷\n見出し\n零|6|"],
			citations: [9, 10],
		}),
	};
	const ranges = [{ page: 1, first: 1, last: 2, firstColumn: 2 }];
	const compare = [
		{ page: 2, first: 1, last: 1 },
		{ page: 2, first: 3, last: 3 },
	];
	async function run(args: object) {
		const r = await execute(
			name,
			{ book, ranges, compare, width: 3, separator: "pipe", ...args },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const a = await run({ take: 2 });
	assert.deepEqual(
		[a.cells, a.equal, a.equalBlank, a.different, a.unknown, a.total, a.next],
		[6, 3, 1, 2, 1, 3, 2],
	);
	assert.equal(a.pages[0].record, "https://host/pages/9");
	assert.equal(a.comparePages[0].record, "https://host/pages/10");
	const [first, second] = a.items;
	assert.deepEqual(
		[first.row, first.column, first.left.text, first.right.text, first.status],
		[1, 1, "01", "1", "different"],
	);
	assert.deepEqual(
		[
			second.row,
			second.column,
			second.left.line,
			second.right.line,
			second.right.start,
		],
		[2, 2, 2, 3, 12],
	);
	const b = await run({ skip: 2 });
	assert.equal(b.next, null);
	assert.deepEqual(
		[b.items[0].left.kind, b.items[0].right.kind, b.items[0].status],
		["missing", "blank", "unknown"],
	);
	assert.equal((await run({ view: "all" })).total, 6);
	assert.equal((await run({ view: "different" })).total, 2);
});
