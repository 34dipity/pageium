import assert from "node:assert/strict";
import { test } from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

const book = "f".repeat(64);
const source = {
	base: "https://host/",
	books: async () => [{ id: book, folder: "", title: "Book" }],
	text: async () => ({
		pages: [
			"年度　項目\r\n昭和八・五　橋を架ける\n",
			"五　学校を移す\n６　学校を開く\n3　学校を閉じる\n四　広場\n昭和九　港\n十　海岸",
			"22　船\n12　交番\n昭和十・二　公園",
		],
		originals: {
			1: "昭和七・五月　工事",
			2: "昭和七・五　学校の工事\n6　学校へ",
		},
		citations: [90, 91, 92],
	}),
};
async function run(args: object = {}) {
	const r = await execute(
		"era_timeline",
		{ book, from: 1, through: 3, ...args },
		source,
		new AbortController().signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}

test("read printed months in the selected range of a single book", async () => {
	const r = await run({ through: 1 });
	assert.equal(r.coverage.selected, 1);
	assert.equal(r.total, 1);
	const [row] = r.items;
	assert.deepEqual(
		[row.page, row.line, row.label, row.era, row.year, row.month],
		[1, 2, "昭和八・五", "昭和", 8, 5],
	);
	assert.equal(row.match, "昭和八・五　橋を架ける");
});

test("respect discontinuities before carrying an era year across pages", async () => {
	const { items } = await run({ take: 20 });
	assert.deepEqual(
		items.map((v: { year: number | null }) => v.year),
		[8, 8, 8, null, null, 9, 9, null, null, 10],
	);
	assert.equal(items[3].kind, "backward");
	assert.equal(items[7].kind, "invalid");
	assert.equal(items[8].kind, "missing");
	assert.equal((await run({ from: 2 })).items[0].year, null);
});

test("read original labels where available without using the current year", async () => {
	const r = await run({ source: "original" });
	assert.equal(r.total, 5);
	assert.equal(r.items.length, 5);
	const [a, b, invalid, missing, c] = r.items;
	assert.equal(a.year, 7);
	assert.equal(b.year, 7);
	assert.equal(b.yearLabel.source, "original");
	assert.equal(b.yearLabel.match, "昭和七・五");
	assert.equal(b.source, "original");
	assert.equal(b.match, "6　学校へ");
	for (const row of [invalid, missing, c]) assert.equal(row.source, "current");
	assert.equal(c.yearLabel.source, "current");
	assert.equal((await run({ source: "original", through: 1 })).total, 0);
});

test("trace the year on an earlier page before filtering months", async () => {
	const r = await run({ era: "昭和", year: 8, month: 6, query: "学校" });
	assert.deepEqual(
		[r.total, r.pages, r.coverage.selected, r.next],
		[1, 1, 3, null],
	);
	const [hit] = r.items;
	assert.deepEqual(
		[
			hit.label,
			hit.kind,
			hit.era,
			hit.year,
			hit.month,
			hit.page,
			hit.line,
			hit.source,
		],
		["６", "carried", "昭和", 8, 6, 2, 2, "current"],
	);
	assert.equal(hit.match, "６　学校を開く");
	assert.equal(hit.record, "https://host/pages/91");
	const y = hit.yearLabel;
	assert.deepEqual(
		[y.match, y.page, y.line, y.source, y.record],
		["昭和八・五", 1, 2, "current", "https://host/pages/90"],
	);
	assert.equal(y.url, `https://host/#book=${book}&folder=&page=1`);
	const { pages } = await source.text();
	for (const item of [hit, y])
		assert.equal(pages[item.page - 1]?.slice(item.start, item.end), item.match);
	assert(
		definitions.some(
			(t) => t.name === "era_timeline" && t.annotations.readOnlyHint,
		),
	);
});

test("report interrupted dates and cite the month before a reversal", async () => {
	const r = await run({ take: 20 });
	assert.deepEqual(r.counts, {
		printed: 3,
		carried: 3,
		missing: 2,
		invalid: 1,
		backward: 1,
	});
	assert.deepEqual(
		r.items.map(
			(row: { kind: string; year: number | null; month: number | null }) => [
				row.kind,
				row.year,
				row.month,
			],
		),
		[
			["printed", 8, 5],
			["carried", 8, 5],
			["carried", 8, 6],
			["backward", null, 3],
			["missing", null, 4],
			["printed", 9, null],
			["carried", 9, 10],
			["invalid", null, 22],
			["missing", null, 12],
			["printed", 10, 2],
		],
	);
	for (const item of r.items) {
		assert.equal(item.yearLabel === null, item.year === null);
		assert.equal(item.era, item.year === null ? null : "昭和");
		if (item.kind !== "backward") assert.equal(item.previous, null);
	}
	const only = await run({ kind: "backward" });
	assert.deepEqual(only.counts, r.counts);
	assert.deepEqual([only.total, only.pages], [1, 1]);
	const prev = only.items[0].previous;
	assert.deepEqual(
		[prev.page, prev.line, prev.match, prev.record],
		[2, 2, "６", "https://host/pages/91"],
	);
	const filtered = await run({ from: 2, through: 2 });
	assert.deepEqual(filtered.counts, {
		printed: 1,
		carried: 1,
		missing: 4,
		backward: 0,
		invalid: 0,
	});
	assert.equal((await run({ query: "昭和" })).total, 0);
	const first = await run({ kind: "carried", take: 1 });
	const rest = await run({ kind: "carried", skip: first.next });
	assert.equal(first.next, 1);
	assert.equal(rest.next, null);
	assert.deepEqual(
		[...first.items, ...rest.items],
		[r.items[1], r.items[2], r.items[6]],
	);
});

test("require one book and explicit ordered pages before loading a chronology", async () => {
	let calls = 0;
	const empty = {
		...source,
		books: async () => {
			calls++;
			return [];
		},
	};
	const scope = { book, from: 1, through: 2 };
	for (const args of [
		{},
		{ book },
		{ book, from: 1 },
		{ book, through: 2 },
		{ from: 1, through: 2 },
		{ ...scope, books: [book] },
		{ ...scope, book: "a" },
		{ ...scope, through: 0 },
		{ ...scope, from: 3 },
		{ ...scope, from: 1.1 },
		{ ...scope, era: "昭" },
		{ ...scope, year: 0 },
		{ ...scope, year: 100 },
		{ ...scope, month: 13 },
		{ ...scope, month: 0 },
		{ ...scope, source: "both" },
		{ ...scope, kind: "all_dates" },
		{ ...scope, query: " " },
		{ ...scope, take: 21 },
		{ ...scope, skip: -1 },
	]) {
		const r = await execute(
			"era_timeline",
			args,
			empty,
			new AbortController().signal,
		);
		assert(!r.ok);
		assert.match(r.text, /arguments/u);
	}
	assert.equal(calls, 0);
});
