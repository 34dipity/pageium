import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("finds repeated phrases in a reading with exact citations", async () => {
	const id = "7".repeat(64);
	const unit = "本 ・",
		before = "巻",
		after = "末";
	const value = `${before}${unit.repeat(4)}本${after}`;
	const pages = [value, "abc".repeat(4), "12".repeat(5), "白金".repeat(4)];
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "sample", folder: "" }],
		text: async () => ({ pages, originals: { 1: "見本".repeat(4) } }),
	};
	const result = await execute(
		"phrase_runs",
		{ take: 1 },
		source,
		new AbortController().signal,
	);
	assert(result.ok, result.text);
	const data = JSON.parse(result.text);
	assert.deepEqual(
		[data.pages, data.books, data.total, data.next],
		[2, 1, 2, 1],
	);
	const [a] = data.items;
	assert.deepEqual(
		[a.start, a.unitEnd, a.end, a.period, a.copies, a.remainder],
		[1, 4, 14, 3, 4, 1],
	);
	assert.deepEqual(
		[a.before, a.after, a.unit, a.match],
		[before, after, unit, value.slice(1, -1)],
	);
	assert.equal(a.source, "current");
	assert.deepEqual(data.longest, a);
});

test("checks filters and offsets in original and current phrase runs", async () => {
	const id = "8".repeat(64);
	const long = `書${"\u0301".repeat(512)}物`;
	const max = `${"頁".repeat(31)}番`;
	const pages = [
		"赤白赤白",
		"赤白赤白",
		"12".repeat(4),
		"abc".repeat(4),
		"天気".repeat(3),
		long.repeat(4),
		max.repeat(4),
		`頁${max}`.repeat(4),
	];
	let calls = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			calls++;
			return [{ id, title: "sample", folder: "" }];
		},
		text: async () => ({
			pages,
			citations: pages.map((_, i) => i + 10),
			originals: { 1: "夏空".repeat(4), 6: "空" },
		}),
	};
	const run = (args: object) =>
		execute("phrase_runs", args, source, new AbortController().signal);
	for (const args of [
		{ min: 2 },
		{ min: 16000001 },
		{ minPeriod: 1 },
		{ minPeriod: 33 },
		{ kind: "words" },
		{ source: "scan" },
		{ take: 21 },
	])
		assert.match((await run(args)).text, /arguments/);
	assert.equal(calls, 0);
	async function read(args: object) {
		const r = await run(args);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const a = await read({ take: 1 });
	assert.deepEqual(
		[a.total, a.longest.period, a.longest.copies, a.next],
		[2, 32, 4, 1],
	);
	const [big] = a.items;
	assert.deepEqual(
		[big.page, big.unit, big.match, big.unitEnd, big.end],
		[6, null, null, long.length, long.length * 4],
	);
	const b = await read({ source: "original" });
	const [first, last] = b.items;
	assert.equal(b.total, 2);
	assert.deepEqual(
		[first.page, first.unit, first.source],
		[1, "夏空", "original"],
	);
	assert.deepEqual(
		[last.record, last.source],
		["https://host/pages/16", "current"],
	);
	const c = await read({ skip: a.next });
	assert.deepEqual(c.items, [a.longest]);
	assert.equal(c.next, null);
	assert.equal((await read({ kind: "letters", min: 3 })).total, 4);
	assert.equal((await read({ kind: "all", min: 3 })).total, 5);
	assert.equal((await read({ minPeriod: 32 })).total, 1);
	assert.equal((await read({ from: 4, through: 5 })).longest, null);
});
