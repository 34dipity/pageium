import assert from "node:assert/strict";
import { test } from "node:test";
import * as table from "../src/analysis/table-cells.mts";

test("locates exact fields before interpreting their values", () => {
	assert("fieldSpans" in table);
	const text = "表\r\n𠮷||é |０";
	const second = [...table.lines(text)][1];
	assert(second);
	const { count, found } = table.fieldSpans(text, second, [3, 2, 5], "pipe");
	assert.equal(count, 4);
	assert.deepEqual(found.get(2), { column: 2, start: 6, end: 6 });
	const cell = found.get(3);
	assert(cell);
	assert.equal(text.slice(cell.start, cell.end), "é ");
	assert.equal(found.has(1) || found.has(5), false);
});

const multiple = {
	from: 1,
	through: 2,
	width: 3,
	skip: 0,
	take: 8,
	source: "current",
	separator: "pipe",
} as const;
const pages = [
	"甲|i|o\n乙||ō",
	`丙|i|o\n丁|i|Ｏ\n注\n戊|i|${"x".repeat(129)}`,
].map((text, i) => ({ text, page: i + 1, book: "b", url: "u" }));
test("counts printed forms without merging visually similar keys", async () => {
	const api = await import("../src/analysis/printed-fields.mts").catch(
		() => null,
	);
	assert(api);
	const r = api.printedFields(pages, { ...multiple, columns: [3, 2] });
	assert.deepEqual([r.rows, r.total, r.next], [4, 3, null]);
	assert.deepEqual(
		r.items.map((item) => ("count" in item ? item.count : null)),
		[2, 1, 1],
	);
	assert.deepEqual(r.excluded, { narrow: 1, wide: 0, long: 1 });
});

test("traces exact or excluded lines without changing the underlying counts", async () => {
	const { printedFields } = await import("../src/analysis/printed-fields.mts");
	const args = { ...multiple, columns: [3, 2] };
	const traced = printedFields(pages, { ...args, values: ["o", "i"], skip: 1 });
	assert.equal(traced.total, 2);
	assert.equal(traced.view, "rows");
	assert.deepEqual(traced.items, [
		{
			values: ["o", "i"],
			page: 2,
			line: 1,
			start: 0,
			end: 5,
			cells: [
				{ column: 3, start: 4, end: 5 },
				{ column: 2, start: 2, end: 3 },
			],
		},
	]);
	const skipped = printedFields(pages, { ...args, view: "excluded", take: 1 });
	assert.deepEqual([skipped.total, skipped.next, skipped.rows], [2, 1, 4]);
	assert.deepEqual(skipped.excluded, traced.excluded);
});

test("matches an independent split across mixed line breaks and ordered fields", async () => {
	const { printedFields } = await import("../src/analysis/printed-fields.mts");
	const tokens = [
		"",
		"〇",
		"０",
		"0",
		" ",
		"a",
		"é",
		"é",
		"x,y",
		"𠮷",
		"__proto__",
	];
	for (const sep of ["pipe", "tab", "space", "ideographic"] as const) {
		const mark = { pipe: "|", tab: "\t", space: " ", ideographic: "　" }[sep];
		const chars = tokens.filter((t) => t !== mark);
		const pairs = chars.flatMap((a) => chars.map((b) => [a, b]));
		const raw = pairs.flatMap((p, i) =>
			Array.from({ length: 1 + (i % 4) }, () => p),
		);
		const pages = Array.from({ length: 4 }, (_, i) => ({
			book: "x",
			page: i + 1,
			url: "u",
			text: raw
				.filter((_r, j) => j % 4 === i)
				.map((pair) => pair.join(mark))
				.join(["\n", "\r\n", "\r", "\u2029"][i]),
		}));
		const args = {
			...multiple,
			width: 2,
			through: 4,
			columns: [2, 1],
			separator: sep,
			take: 13,
		};
		const expected = pages.flatMap((p) =>
			p.text.split(/\r\n|[\r\n\u2029]/u).map((s) => s.split(mark).reverse()),
		);
		const unique = expected
			.filter(
				(p, i) =>
					expected.findIndex((v) => v[0] === p[0] && v[1] === p[1]) === i,
			)
			.map((values) => ({
				values,
				count: expected.filter((v) => v[0] === values[0] && v[1] === values[1])
					.length,
			}))
			.sort((a, b) => b.count - a.count);
		let skip = 0;
		const actual = [];
		for (;;) {
			const r = printedFields(pages, { ...args, skip });
			assert.equal(r.total, unique.length);
			assert.equal(r.rows, expected.length);
			for (const group of r.items) {
				assert("first" in group);
				actual.push({ values: group.values, count: group.count });
			}
			if (r.next === null) break;
			assert.equal(r.next, skip + 13);
			skip = r.next;
		}
		assert.deepEqual(actual, unique);
	}
});
