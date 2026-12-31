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
