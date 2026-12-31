import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("pages through cited fields in an imported table", async () => {
	const book = "2".repeat(64);
	const text = `表\r中部　２　　四\n${"注".repeat(41)}`;
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "book", folder: "" }],
		text: async () => ({
			pages: ["変更"],
			citations: [25],
			originals: { 1: text },
		}),
	};
	const run = async (o: object) => {
		const r = await execute(
			"table_rows",
			{ book, page: 1, source: "original", ...o },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	};
	const a = await run({ firstLine: 2, width: 2, take: 1 });
	assert.equal(a.record, "https://host/pages/25");
	assert.equal(a.digest, createHash("sha256").update(text).digest("hex"));
	assert.equal(a.next, 3);
	const [r] = a.rows;
	assert.deepEqual(
		[r.start, r.end, r.line, r.count, r.nextColumn],
		[2, 9, 2, 4, 3],
	);
	assert.equal(r.cells[1].value, "2");
	const b = await run({ firstLine: 2, firstColumn: r.nextColumn });
	assert.equal(b.rows[0].cells[0].kind, "blank");
	assert.equal(b.rows[0].cells[1].value, "4");
	assert.equal(b.rows[0].nextColumn, null);
	const last = await run({ firstLine: a.next });
	assert.equal(last.next, null);
	assert.equal(last.rows[0].cells[0].kind, "long");
	assert.equal(last.rows[0].cells[0].text, null);
});

test("keeps citations independent of row paging and checks bounds before reading", async () => {
	const book = "e".repeat(64);
	let calls = 0;
	const pages = [
		Array(9)
			.fill(Array(33).fill("\0".repeat(40)).join(" "))
			.join("\n"),
	];
	const source = {
		base: "https://host/",
		books: async () => {
			calls++;
			return [{ id: book, title: "table", folder: "" }];
		},
		text: async () => ({ pages }),
	};
	const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
	const run = (tool: string, args: object) =>
		execute(
			tool,
			{ book, page: 1, separator: "space", ...args },
			source,
			new AbortController().signal,
		);
	for (const args of [
		{ lines: [1, 1] },
		{ lines: [1.25] },
		{ columns: [1, 2, 2] },
		{ lines: [0] },
		{ columns: [1] },
		{ axis: "columns" },
		{ nextLines: [] },
		{ lines: range(33) },
		{ lines: range(32), nextLines: [1] },
		{ page: 100000, nextLines: [1] },
		{ lines: range(5), columns: range(26) },
		{ blanks: "infer" },
		{ comma: "infer" },
		{ separator: "" },
		{ path: "file" },
	]) {
		const r = await run("table_totals", {
			lines: [1],
			columns: [1, 2],
			...args,
		});
		assert(!r.ok);
		assert.match(r.text, /arguments/);
	}
	assert.equal(calls, 0);
	const r = await run("table_rows", { width: 32, take: 20 });
	assert(r.ok, r.text);
	const page = JSON.parse(r.text);
	assert.equal(page.next, 5);
	assert.equal(page.rows[3].nextColumn, 33);
	assert(!Object.hasOwn(page, "start"));
	assert(!Object.hasOwn(page, "end"));
	const t = await run("table_totals", {
		columns: range(32),
		lines: range(4),
		axis: "columns",
	});
	assert(t.ok, t.text);
	const info = JSON.parse(t.text);
	assert.equal(info.series.length, 32);
	assert.equal(info.series[0].status, "incomplete");
	assert.equal(info.pages[0].digest, page.digest);
});
