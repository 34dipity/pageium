import assert from "node:assert/strict";
import { test } from "node:test";
import { eraLabel } from "../src/analysis/era-label.mts";

test("preserve printed fields for full era names and standalone months", () => {
	for (const era of ["明治", "大正", "昭和", "平成", "令和"]) {
		for (const [label, year, month] of [
			["元", 1, null],
			["元・一", 1, 1],
			["十・三", 10, 3],
			["〇九・九", 9, 9],
			["１５・12", 15, 12],
			["３２・一二", 32, 12],
			["九十九・二十三", 99, 23],
			["零・00", 0, 0],
		]) {
			assert.deepEqual(eraLabel(era + label), { era, year, month });
		}
	}
	for (const [label, month] of [
		["1", 1],
		["０５", 5],
		["十二", 12],
		["二二", 22],
		["00", 0],
	] as const) {
		assert.deepEqual(eraLabel(label), { era: null, year: null, month });
	}
	for (const label of [
		"",
		"大正",
		"大3・1",
		"明治三・",
		"一・二",
		"年度",
		"昭和2・1・3",
		"令和五年",
		"令和1／5",
		"大正1・元",
		"令和一二三",
		"令和十十",
		"三月",
		"1999",
		"99日",
		"□",
		"十□",
		"三 ",
		"令和一\n",
		"四　文章",
	])
		assert.equal(eraLabel(label), null, label);
});
