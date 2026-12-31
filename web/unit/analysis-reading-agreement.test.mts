import assert from "node:assert/strict";
import { test } from "node:test";

test("reports short gaps with support from a strict majority of engines", async () => {
	const api = await import("../src/analysis/reading-agreement.mts").catch(
		() => null,
	);
	assert(api);
	const refs = ["paper", "ink"].map((engine) => ({
		engine,
		text: "春夏秋冬ロabcd",
	}));
	const result = api.agreement("春夏秋冬口abcd", refs);
	assert.equal(result.required, 2);
	assert.deepEqual(result.gaps, [
		{
			start: 4,
			end: 5,
			support: [
				{ engine: "paper", start: 4, end: 5 },
				{ engine: "ink", start: 4, end: 5 },
			],
		},
	]);
	const tie = api.agreement("春夏秋冬口abcd", [
		...refs,
		{ engine: "note", text: "春夏秋冬字abcd" },
		{ engine: "type", text: "春夏秋冬字abcd" },
	]);
	assert.equal(tie.required, 3);
	assert.deepEqual(tie.gaps, []);
});

test("preserves original offsets and excludes broad or unbounded differences", async () => {
	const api = await import("../src/analysis/reading-agreement.mts");
	const { agreement } = api;
	const run = (page: string, ...readings: string[]) =>
		agreement(
			page,
			readings.map((text, i) => ({ engine: `e${i}`, text })),
		);
	const a = "序章📖あ",
		b = "夏秋冬春",
		c = "本文末尾";
	const source = `${a}口${b}${c}`;
	const x = `${a}ロ${b}結び${c}`,
		y = `　${a}ロ${b}結 び${c}`;
	const out = run(source, x, y, source);
	assert.equal(out.required, 2);
	assert.equal(out.units, 13);
	assert.equal(out.engines.length, 3);
	assert.deepEqual(out.engines[0], {
		engine: "e0",
		units: 15,
		matched: 12,
		crossed: 0,
	});
	assert.deepEqual(out.gaps, [
		{
			start: 5,
			end: 6,
			support: [
				{ engine: "e0", start: 5, end: 6 },
				{ engine: "e1", start: 6, end: 7 },
			],
		},
		{
			start: 10,
			end: 10,
			support: [
				{ engine: "e0", start: 10, end: 12 },
				{ engine: "e1", start: 11, end: 14 },
			],
		},
	]);
	assert.deepEqual(run(source, x, y, source, source).gaps, []);
	assert.equal(run(source, x, y, x, source).required, 3);
	assert.deepEqual(run(source, x, source).gaps, []);
	assert.deepEqual(
		run(source, x, x.replace("ロ", "日")).gaps.map((d) => d.start),
		[10],
	);
	const extra = run(`${a}余分${b}`, `${a}  ${b}`, a + b);
	assert.deepEqual(extra.gaps, [
		{
			start: 5,
			end: 7,
			support: [
				{ engine: "e0", start: 5, end: 5 },
				{ engine: "e1", start: 5, end: 5 },
			],
		},
	]);
	assert.equal(
		run(`${a}口${b}`, `${a}は\u3099${b}`, `${a}ば${b}`).gaps.length,
		1,
	);
	assert.deepEqual(
		run(`${a}ば${b}`, `${a}は\u3099${b}`, `${a}ば${b}`).gaps,
		[],
	);
	for (const [n, m, want] of [
		[12, 60, 1],
		[13, 1, 0],
		[1, 61, 0],
		[0, 60, 1],
		[12, 0, 1],
	] as const) {
		const other = a + "新".repeat(m) + b;
		assert.equal(run(a + "元".repeat(n) + b, other, other).gaps.length, want);
	}
	assert.deepEqual(run("abcde", "Xbcde", "Xbcde").gaps, []);
	assert.deepEqual(run("abcde", "abcdF", "abcdF").gaps, []);
});
