import assert from "node:assert/strict";
import test from "node:test";
import { withinBudget } from "../src/analysis/table-sections.mts";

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
