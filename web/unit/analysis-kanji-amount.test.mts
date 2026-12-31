import assert from "node:assert/strict";
import { test } from "node:test";
import { kanjiAmount } from "../src/analysis/kanji-amount.mts";

test("reads groups of four kanji digits with descending units", async () => {
	for (const [form, expected] of [
		["十", 10n],
		["十二", 12n],
		["一十", 10n],
		["二百八", 208n],
		["千三十", 1030n],
		["一万", 10000n],
		["十二万三千五十六", 123056n],
		["百億四千", 10000004000n],
		["一兆二億三万四", 1000200030004n],
		[
			"九千九百九十九兆九千九百九十九億九千九百九十九万九千九百九十九",
			9999999999999999n,
		],
	] as const)
		assert.equal(kanjiAmount(form), expected, form);
	for (const form of [
		"",
		"万",
		"万一",
		"千万億",
		"一万万",
		"二億三億",
		"一万一兆",
		"一億万一",
		"十一百",
		"百千",
		"十十",
		"一一十",
		"二十一二",
		"一二万",
		"二億一二",
		"二〇万",
		"零十",
		"百〇",
		"９百",
		"1万",
		"一万3",
		"一.二万",
		"弐拾",
		"＋百",
		"百円",
		"一百\n",
	])
		assert.equal(kanjiAmount(form), null, form);
});
