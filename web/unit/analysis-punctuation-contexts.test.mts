import assert from "node:assert/strict";
import { test } from "node:test";
import {
	alternatives,
	aroundReading,
} from "../src/analysis/reading-contexts.mts";

test("keeps punctuation outside the reading and alternatives", () => {
	const hits = (s: string, w = 1) => [
		...aroundReading(s, "一", w, "all", undefined, "punctuation"),
	];
	assert.deepEqual(hits("か\u3099一、"), [
		{ left: "が", right: "、", at: { from: 0, start: 2, end: 3, to: 4 } },
	]);
	assert.deepEqual(hits("外）\r\n一十頭", 2), [
		{ left: "外）", right: "十頭", at: { from: 0, start: 4, end: 5, to: 7 } },
	]);
	assert.deepEqual(hits("月夜一\n。朝", 2), [
		{ left: "月夜", right: "。朝", at: { from: 0, start: 2, end: 3, to: 6 } },
	]);
	for (const s of [
		"海一山",
		"、一。",
		"川一。\uFE00",
		"、 一月",
		"川一\n\n。",
		"川\n一\n。",
		"山一\u{E0100}、",
	])
		assert.deepEqual(hits(s), []);
	for (const s of [
		"。文一、申",
		"外月一、。",
		"海山一晴、",
		"海）一十2",
		"海）一\n\n十日",
	])
		assert.deepEqual(hits(s, 2), []);
	const pairs = new Map([
		["が", new Map([["、", "comma"]])],
		["）", new Map([["十", "bracket"]])],
	]);
	const pages = [
		"が一、が、）二十",
		"か\u3099の、が、が二。が二、が！、がx、が\n、",
		"）一\n十）十が𠮷、",
		"）千百三十）？十",
	].map((text, i) => ({ book: "a", page: i + 1, url: "/", text }));
	const rows = alternatives(
		pages,
		{
			reading: "一",
			boundary: "punctuation",
			layout: "all",
			width: 1,
			gap: 3,
			evidence: "other_pages",
		},
		pairs,
	);
	assert.deepEqual(
		Array.from(rows, (h) => [
			h.context,
			h.page.page,
			h.form,
			h.at.start,
			h.at.end,
		]),
		[
			["bracket", 1, "二", 6, 7],
			["comma", 2, "の", 2, 3],
			["comma", 2, "", 5, 5],
			["comma", 2, "二", 10, 11],
			["comma", 3, "𠮷", 7, 9],
			["bracket", 4, "千百三", 1, 4],
		],
	);
});
