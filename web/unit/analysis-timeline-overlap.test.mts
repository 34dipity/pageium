import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("presents shared chronology dates in calendar order with two books", async () => {
	const ids = ["1", "2", "3"].map((c) => c.repeat(64));
	const first = "1・2　始業",
		other = "二・二九　便",
		both = [other, first, "1・　年始", "4・31　便"];
	const series = (...lines: string[]) =>
		["二〇〇〇年", "近隣関係事項", ...lines].join("\n");
	const source = {
		base: "https://host/",
		books: async () => ids.map((id) => ({ id, title: "example", folder: "" })),
		text: async (id: string) => ({
			pages:
				id === ids[0]
					? [series(...both, other), series(first, "2・3　節分")]
					: [series(...both)],
			originals: id === ids[1] ? { 1: series(first) } : undefined,
		}),
	};
	async function read(args: object) {
		const r = await execute(
			"timeline_overlap",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const a = await read({ take: 1 });
	assert.equal(a.entries, 9);
	assert.equal(a.dates, 3);
	assert.equal(a.total, 2);
	assert.equal(a.matchedEntries, 8);
	assert.equal(a.next, 1);
	const item = a.items[0];
	assert.deepEqual(
		[item.year, item.month, item.day, item.count, item.pages, item.books],
		[2000, 1, 2, 4, 4, 3],
	);
	assert.deepEqual(
		item.samples.map((t: { book: string }) => t.book),
		ids.slice(0, 2),
	);
	const b = await read({ skip: a.next, minBooks: 3 });
	assert.equal(b.next, null);
	assert.equal(b.items[0].pages, 3);
	assert.equal(b.items[0].samples[0].match, other);
	assert.equal((await read({ minBooks: 3, source: "original" })).total, 1);
	assert.equal((await read({ day: 29 })).entries, 4);
	assert.equal((await read({ books: [ids[0]] })).total, 0);
});

test("rejects a chronology selection with over fifty thousand dates", async () => {
	const id = "1".repeat(64);
	const labels = Array.from(
		{ length: 252 },
		(_, i) => `${1 + Math.floor(i / 21)}・${1 + (i % 21)}　記`,
	);
	const pages = Array.from({ length: 200 }, (_, i) =>
		[`${1800 + i}年`, "月日　地域", ...labels].join("\n"),
	);
	const books = async () => [{ id, title: "example", folder: "" }];
	const source = {
		base: "https://host/",
		books,
		text: async () => ({ pages }),
	};
	const { signal } = new AbortController();
	const result = await execute("timeline_overlap", {}, source, signal);
	assert(!result.ok);
	assert.match(result.text, /50,000 distinct dates/u);
	assert.match(result.text, /year/u);
	const part = await execute(
		"timeline_overlap",
		{ year: 1800 },
		source,
		signal,
	);
	assert(part.ok);
	const data = JSON.parse(part.text);
	assert.equal(data.dates, 252);
	assert.equal(data.total, 0);
});

test("includes the chosen book first even when two books precede it", async () => {
	const ids = ["a", "b", "c", "d"].map((s) => s.repeat(64)),
		[first, second, anchor] = ids;
	assert(first && second && anchor);
	const page = (label: string) =>
		["2000年", "月日　町の動向", `${label}　記事`].join("\n");
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			reads++;
			return ids.map((id) => ({ id, title: "sample", folder: "" }));
		},
		text: async (id: string) => ({
			pages:
				id === anchor
					? [page("5・2"), page("5・2")]
					: [page("5・1"), page("5・2")],
		}),
	};
	const run = (args: object) =>
		execute("timeline_overlap", args, source, new AbortController().signal);
	assert(!(await run({ anchorBook: anchor, books: [first, second] })).ok);
	assert(!(await run({ anchorBook: 4 })).ok);
	assert.equal(reads, 0);
	const r = await run({ anchorBook: anchor, minBooks: 4 });
	assert(r.ok, r.text);
	const data = JSON.parse(r.text);
	assert.equal(data.total, 1);
	assert.equal(data.entries, 8);
	assert.equal(data.dates, 2);
	assert.equal(data.matchedEntries, 5);
	const date = data.items[0];
	assert.equal(date.day, 2);
	const [a, b] = date.samples;
	assert.equal(a.book, anchor);
	assert.equal(a.page, 1);
	assert.equal(b.book, first);
	const early = await run({
		books: [anchor, second, first],
		anchorBook: anchor,
	});
	assert(early.ok);
	assert.equal(JSON.parse(early.text).items[0].samples[1].book, second);
	const absent = await run({ anchorBook: anchor, day: 1 });
	assert(absent.ok);
	assert.equal(JSON.parse(absent.text).total, 0);
});

test("keeps later chronology dates after a partly legible number", async () => {
	const ids = ["1".repeat(64), "2".repeat(64)];
	const labels = [
		"1・2□",
		"2□・3",
		"〓二・十\uFFFD",
		"１□～十二",
		"三～□十",
		"1・3",
	];
	const text = (list: string[]) =>
		["2000年", "月日　地域", ...list.map((t) => `${t}　記事`)].join("\n");
	const source = {
		base: "https://host/",
		books: async () => ids.map((id) => ({ id, title: "example", folder: "" })),
		text: async (id: string) => ({
			pages: [text(id === ids[0] ? labels : ["1・3"])],
		}),
	};
	const { signal } = new AbortController();
	const r = await execute(
		"timeline_entries",
		{ books: [ids[0]] },
		source,
		signal,
	);
	assert(r.ok, r.text);
	const { counts, items } = JSON.parse(r.text);
	assert.deepEqual(
		items.map((row: { label: string }) => row.label),
		labels,
	);
	assert.equal(counts.unclear, 5);
	assert.deepEqual(
		items.map(
			(row: {
				month: number | null;
				day: number | null;
				throughMonth: number | null;
			}) => [row.month, row.day, row.throughMonth],
		),
		[
			[1, null, null],
			[null, 3, null],
			[null, null, null],
			[null, null, 12],
			[3, null, null],
			[1, 3, null],
		],
	);
	const shared = await execute("timeline_overlap", {}, source, signal);
	assert(shared.ok);
	const data = JSON.parse(shared.text);
	assert.equal(data.entries, 2);
	assert.equal(data.total, 1);
	assert.equal(data.items[0].day, 3);
	const { timelineLabel } = await import("../src/analysis/timeline-label.mts");
	for (const bad of [
		"1・2日",
		"1・字□",
		"□意・3",
		"1～",
		"～□",
		"一一十・四",
		"山～3",
	])
		assert.equal(timelineLabel(2000, bad), null, bad);
});
