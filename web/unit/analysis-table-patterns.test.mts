import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

const name = "table_patterns",
	book = "e".repeat(64);
const selection = { book, from: 2, through: 3, width: 3, columns: [3, 2] };
const signal = new AbortController().signal;
const source = {
	base: "https://host/",
	books: async () => [{ id: book, title: "A", folder: "" }],
};
test("counts exact field combinations across pages and cites each row", async () => {
	assert(definitions.find((t) => t.name === name)?.annotations.readOnlyHint);
	const second = "表\r\n𠮷　　A\r乙　e　ō\u2028丙　e　o\u2029欄　多　過　ぎ",
		third =
			"丁　　A\n戊　e　ō\n己　a　\n庚　e　Ｏ\n辛　e　 o \n壬　e　" +
			"値".repeat(129);
	const pages = ["外　　A", second, third, "外　　A"];
	const data = {
		...source,
		text: async () => ({
			pages,
			citations: [1, 7, 8, 9],
			originals: { 2: "甲　あ　a", 3: "乙　あ　a" },
		}),
	};
	const run = async (args: object = {}) => {
		const result = await execute(name, { ...selection, ...args }, data, signal);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	};
	const r = await run({ take: 1 });
	assert.deepEqual([r.view, r.rows, r.total, r.next], ["groups", 8, 6, 1]);
	assert.deepEqual(r.excluded, { narrow: 1, wide: 1, long: 1 });
	assert.deepEqual(
		r.pages.map((p: { page: number }) => p.page),
		[2, 3],
	);
	assert.equal(
		r.pages[0].digest,
		createHash("sha256").update(second).digest("hex"),
	);
	assert.equal(r.pages[1].record, "https://host/pages/8");
	const [g] = r.items;
	assert.deepEqual([g.values, g.count], [["A", ""], 2]);
	assert.deepEqual(g.first, {
		page: 2,
		line: 2,
		start: 3,
		end: 8,
		cells: [
			{ column: 3, start: 7, end: 8 },
			{ column: 2, start: 6, end: 6 },
		],
	});
	const rest = await run({ skip: r.next });
	assert.equal(rest.next, null);
	assert.deepEqual(
		rest.items.map((x: { values: string[] }) => x.values),
		[
			["ō", "e"],
			["o", "e"],
			["", "a"],
			["Ｏ", "e"],
			[" o ", "e"],
		],
	);
	const rows = await run({ values: g.values, skip: 1 });
	assert.deepEqual([rows.view, rows.total, rows.next], ["rows", 2, null]);
	assert.deepEqual([rows.items[0].page, rows.items[0].line], [3, 1]);
	assert.equal((await run({ values: ["a", ""] })).total, 0);
	const all = await run({ view: "rows" });
	assert.equal(all.total, 8);
	assert.deepEqual(all.items[1].values, ["ō", "e"]);
	const skipped = await run({ view: "excluded" });
	assert.equal(skipped.total, 3);
	assert.equal(skipped.items[2].end - skipped.items[2].start, 133);
	assert.deepEqual(
		skipped.items.map(
			(r: { page: number; line: number; width: number; reason: string }) => [
				r.page,
				r.line,
				r.width,
				r.reason,
			],
		),
		[
			[2, 1, 1, "narrow"],
			[2, 5, 4, "wide"],
			[3, 6, 3, "long"],
		],
	);
	const imported = await run({ source: "original" });
	assert.equal(imported.pages[1].source, "original");
	assert.deepEqual(
		[imported.total, imported.items[0].values, imported.items[0].count],
		[1, ["a", "あ"], 2],
	);
});

test("matches long spellings exactly while amount limits stay in force", async () => {
	const word = "a→(a)→b→c".repeat(5);
	const boundary = "𠮷".repeat(64);
	const strings = [
		word,
		boundary,
		boundary.concat("x"),
		word.concat("z"),
		"a".repeat(4096),
	];
	const data = {
		...source,
		text: async () => ({ pages: [strings.map((s) => `項　${s}`).join("\n")] }),
	};
	const args = { book, from: 1, through: 1, width: 2, columns: [2] };
	for (const value of [word, boundary]) {
		const r = await execute(name, { ...args, values: [value] }, data, signal);
		assert(r.ok, r.text);
		const x = JSON.parse(r.text);
		assert.deepEqual(
			[x.total, x.rows, x.excluded.long, x.items[0].values],
			[1, 3, 2, [value]],
		);
	}
	const amounts = await execute(
		"table_rows",
		{ book, page: 1, width: 2 },
		data,
		signal,
	);
	assert(amounts.ok);
	assert.equal(JSON.parse(amounts.text).rows[0].cells[1].kind, "long");
	const head = await execute(name, { ...args, columns: [1] }, data, signal);
	assert(head.ok);
	assert.equal(JSON.parse(head.text).rows, 5);
});
