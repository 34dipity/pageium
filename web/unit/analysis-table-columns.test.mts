import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { withinBudget } from "../src/analysis/table-sections.mts";
import { InputError } from "../src/analysis/tool.mts";

test("enforces the line budget and order for each column", async () => {
	const api = await import("../src/analysis/table-columns.mts").catch(
		() => null,
	);
	assert(api);
	const target = api.columnField(512),
		reference = api.columnField(1024);
	const a = { page: 1, first: 1, last: 2 },
		b = { page: 1, first: 4, last: 4 },
		c = { page: 2, first: 1, last: 3 };
	const column = { column: 2, ranges: [a, b, c] };
	assert(target.accepts(column));
	const range = (last: number) => ({ column: 1, ranges: [{ ...a, last }] });
	assert(target.accepts(range(512)));
	assert(!target.accepts(range(513)));
	assert(reference.accepts(range(1024)));
	assert(!reference.accepts(range(1025)));
	assert(!withinBudget(range(513).ranges));
	const many = Array.from({ length: 16 }, (_, i) => ({ ...a, page: i + 1 }));
	assert(target.accepts({ ...column, ranges: many }));
	for (const ranges of [
		[],
		new Array(1),
		[a, a],
		[c, a],
		[b, a],
		[{ ...a, first: 0 }],
		[{ ...a, last: 0 }],
		[{ ...a, path: "x" }],
		[...many, { ...a, page: 17 }],
		[a, { ...b, first: 2 }],
		[{ ...a, last: 512 }, c],
	])
		assert(!target.accepts({ column: 2, ranges }));
	for (const value of [
		null,
		{},
		[],
		{ ...column, extra: 1 },
		{ ...column, column: 0 },
		{ ...column, column: 1.2 },
		{ ...column, column: 32000002 },
	])
		assert(!target.accepts(value));
});

test("selects one bounded column and cites the reading behind each range", async () => {
	const api = await import("../src/analysis/table-columns.mts");
	assert.equal(typeof api.readColumn, "function");
	const a = { page: 1, first: 1, last: 2 },
		b = { page: 1, first: 4, last: 4 },
		c = { page: 2, first: 1, last: 3 };
	const column = { column: 2, ranges: [a, b, c] };
	const raw = "1| 𠮷□ |a\r\n2\nskip|name\u20283||b";
	const pages = [
		raw,
		`4|abc\r5|${"x".repeat(41)}\u20296|${"y".repeat(40)}`,
	].map((original, i) => ({
		book: "b",
		url: "u",
		page: i + 1,
		text: "other",
		original,
	}));
	const result = api.readColumn(pages, column, "pipe", "original");
	assert.deepEqual(
		result.pages.map((p) => [p.page, p.source, p.reviewed, p.digest]),
		pages.map((p) => [
			p.page,
			"original",
			true,
			createHash("sha256").update(p.original).digest("hex"),
		]),
	);
	assert(result.pages.every((p) => !("text" in p)));
	assert.deepEqual(
		result.rows.map((r) => [r.page, r.line, r.column, r.text, r.issue]),
		[
			[1, 1, 2, " 𠮷□ ", null],
			[1, 2, 2, null, "missing"],
			[1, 4, 2, "", null],
			[2, 1, 2, "abc", null],
			[2, 2, 2, null, "long"],
			[2, 3, 2, "y".repeat(40), null],
		],
	);
	for (const r of result.rows) {
		if (r.issue !== null) continue;
		assert.equal(pages[r.page - 1]?.original.slice(r.start, r.end), r.text);
	}
	assert.throws(
		() => api.readColumn(pages, column, "pipe", "current"),
		InputError,
	);
	assert.throws(
		() => api.readColumn(pages.slice(0, 1), column, "pipe", "original"),
		/page/,
	);
});
