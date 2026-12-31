import assert from "node:assert/strict";
import { test } from "node:test";

import { rankChanges } from "../src/analysis/revision-ranking.mts";

test("rank by distinct pages before occurrence count and preserve target order", () => {
	function edited(page: number, changed: string, repeat = 1) {
		return {
			book: "a",
			url: "u",
			page,
			text: `月${changed}日。`.repeat(repeat),
			original: "月0日。".repeat(repeat),
		};
	}
	const txt = "月0日";
	const a = { book: "b", url: "u", page: 9, text: `${txt}${txt}` };
	const z = { ...a, page: 1, text: txt };
	const pages = [
		a,
		edited(1, "三", 5),
		edited(2, "五"),
		edited(3, "四", 2),
		edited(4, "五"),
		edited(5, "四"),
		z,
	];
	const opts = {
		width: 1,
		minPages: 1,
		kind: "all",
		target: "current",
		evidence: "selection",
	} as const;
	const { rows, targets } = rankChanges(pages, opts);
	assert.equal(targets, 7);
	assert.deepEqual(
		rows.map((r) => [r.output, r.page.page, r.start]),
		["四", "五", "三"].flatMap((x) => [
			[x, 9, 1],
			[x, 9, 4],
			[x, 1, 1],
		]),
	);
	assert.equal(
		rankChanges(pages, { ...opts, evidence: "same_book" }).rows.length,
		0,
	);
	assert.equal(rankChanges(pages, { ...opts, minPages: 2 }).rows.length, 6);
	assert.equal(
		rankChanges(pages, { ...opts, target: "unreviewed" }).targets,
		2,
	);
	assert.equal(rankChanges(pages, { ...opts, target: "original" }).targets, 5);
	assert.equal(
		rankChanges(pages, { ...opts, kind: "insertion" }).rows.length,
		0,
	);
});

test("bound indexed changes, page comparisons and suggestions", () => {
	const opts = {
		width: 1,
		minPages: 1,
		kind: "all",
		target: "unreviewed",
		evidence: "selection",
	} as const;
	const source = {
		book: "a",
		page: 1,
		text: "海の家",
		original: "海0家",
		url: "x",
	};
	const target = {
		book: "a",
		page: 2,
		text: source.original.repeat(50001),
		url: "x",
	};
	assert.throws(() => rankChanges([source, target], opts), /analysis limit/u);
	const heavy = Array.from({ length: 1001 }, (_, i) => ({
		...source,
		page: i + 1,
		original: "海0家。".repeat(50),
		text: "海の家。".repeat(50),
	}));
	assert.throws(() => rankChanges(heavy, opts), /analysis limit/u);
	const forms = heavy.map((p, i) => ({
		...source,
		page: p.page,
		text: `海${String.fromCodePoint(0x5000 + i)}家`,
	}));
	const many = Array.from({ length: 500 }, (_, i) => ({
		...target,
		page: i + 1,
		book: "b",
		text: source.original,
	}));
	assert.throws(
		() =>
			rankChanges(
				[
					...forms,
					{
						...source,
						page: 1002,
						text: `海${String.fromCodePoint(0x5000)}家`,
					},
					...many,
				],
				{ ...opts, minPages: 2 },
			),
		/analysis limit/u,
	);
});
