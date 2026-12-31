import assert from "node:assert/strict";
import { test } from "node:test";

test("finds printed dates without guessing an era or splitting a number", async () => {
	const api = await import("../src/analysis/printed-dates.mts").catch(
		() => null,
	);
	assert(api);
	const text =
		"𠮷 令和元年５月１日・明治三十三年 昭和　十四年 五月 二日\n平成十年四月 ２０２４年 二〇〇八年二月 千九百三十五年十二月四日 〔大元・８・18〕 昭・11・2・35 2024-3-2　２０２４／０１／０２";
	assert.deepEqual(
		[...api.printedDates(text)].map((d) =>
			[text.slice(d.start, d.end), d.era, d.year, d.month, d.day].join("|"),
		),
		[
			"令和元年５月１日|令和|1|5|1",
			"明治三十三年|明治|33||",
			"昭和　十四年 五月 二日|昭和|14|5|2",
			"平成十年四月|平成|10|4|",
			"２０２４年||2024||",
			"二〇〇八年二月||2008|2|",
			"千九百三十五年十二月四日||1935|12|4",
			"大元・８・18|大正|1|8|18",
			"昭・11・2・35|昭和|11|2|35",
			"2024-3-2||2024|3|2",
			"２０２４／０１／０２||2024|1|2",
		],
	);
	for (const s of [
		"元年",
		"十二年間",
		"昭五年",
		"十百年",
		"百万二千年",
		"１００００年",
		"平2.3・4",
		"13/1/2",
		"2024/3/45678",
		"令和1年\uFE00",
		"2020.1.2.3",
		"昭和\n11年",
		"昭5・2",
	])
		assert.deepEqual([...api.printedDates(s)], [], s);
});

test("filters long numeric fields from compact dates without a written era", async () => {
	const { printedDates } = await import("../src/analysis/printed-dates.mts");
	const text =
		"0000-00-0000 二〇二四・三四五六・一二 2009.003.04 2024.3.003 2024.5.6.7 2000.1.20 一九三三・五・二六 昭3・11・335";
	const dates = Array.from(printedDates(text), (d) =>
		text.slice(d.start, d.end),
	);
	assert.deepEqual(dates, ["2000.1.20", "一九三三・五・二六", "昭3・11・335"]);
});

test("keeps both printed years together in either order", async () => {
	const { printedDates } = await import("../src/analysis/printed-dates.mts");
	const text =
		"明治三十一(一八九八)年6月 十年 一九三三（昭和八）年四月一日 令和元 (2019) 年 2030年 明33(1900)年";
	assert.deepEqual(
		Array.from(printedDates(text), (d) => [
			text.slice(d.start, d.end),
			d.era,
			d.year,
			d.unmarkedYear,
			d.month,
			d.day,
		]),
		[
			["明治三十一(一八九八)年6月", "明治", 31, 1898, 6, null],
			["一九三三（昭和八）年四月一日", "昭和", 8, 1933, 4, 1],
			["令和元 (2019) 年", "令和", 1, 2019, null, null],
			["2030年", null, 2030, 2030, null, null],
		],
	);
	for (const v of [
		"昭和元(一)年",
		"明治二（1912)年",
		"2015（2030）年",
		"平成六(大正元)年",
		"昭和四(1990)・2・3",
	])
		assert.deepEqual([...printedDates(v)], [], v);
});

test("locates a marked date across a single line break in the original offsets", async () => {
	const { wrappedDates } = await import("../src/analysis/printed-dates.mts");
	assert(wrappedDates);
	const text =
		"😀明治四十\n二年一月一日、昭和2年\r\n3月、令和２年１月三\n日。二千二十四年\n五月、一九三三(昭和八)\n年四月。";
	assert.deepEqual(
		Array.from(wrappedDates(text), (d) => [
			text.slice(d.start, d.end),
			d.year,
			d.month,
			d.day,
		]),
		[
			["明治四十\n二年一月一日", 42, 1, 1],
			["昭和2年\r\n3月", 2, 3, null],
			["令和２年１月三\n日", 2, 1, 3],
			["二千二十四年\n五月", 2024, 5, null],
			["一九三三(昭和八)\n年四月", 8, 4, null],
		],
	);
	for (const t of [
		"令和元年",
		"昭和三年\n平成三年",
		"昭和2年\n\n三月",
		"令和三\n年\uFE00",
		"2020.1.\n3",
		"2020年\n2022年",
	])
		assert.deepEqual([...wrappedDates(t)], [], t);
});

test("preserves an unmarked year after a word that ends in an era initial", async () => {
	const { printedDates, wrappedDates } = await import(
		"../src/analysis/printed-dates.mts"
	);
	const a = "説明2024年、多大２０００年度、昭・4・7・15";
	assert.deepEqual(
		Array.from(printedDates(a), (d) => [a.slice(d.start, d.end), d.era]),
		[
			["2024年", null],
			["２０００年度", null],
			["昭・4・7・15", "昭和"],
		],
	);
	const b = `${"年\n".repeat(10000)}令和\n元年`;
	assert.deepEqual(
		Array.from(wrappedDates(b), (d) => b.slice(d.start, d.end)),
		["令和\n元年"],
	);
});

test("rejects a compact date inside a longer number sequence with spaces", async () => {
	const { printedDates } = await import("../src/analysis/printed-dates.mts");
	for (const blanks of [" ", "\t", "　", " \t　"]) {
		for (const part of ["2024.1.2", "昭2.1.2", "二〇二四.三.五"]) {
			for (const form of [
				`${part}${blanks}.3`,
				`${part}.${blanks}3`,
				`${part}${blanks}.${blanks}3`,
			])
				assert.deepEqual([...printedDates(form)], [], form);
		}
		for (const form of [
			`7${blanks}.2024.1.2`,
			`7.${blanks}2024.1.2`,
			`７${blanks}／${blanks}２０２４／１／２`,
		])
			assert.deepEqual([...printedDates(form)], [], form);
	}
	const text =
		"2024 . 1 . 2　. 予定 2025.3.4\n.5、昭3 ・ 三 ・ 五。1. 2024年度";
	assert.deepEqual(
		Array.from(printedDates(text), (d) => text.slice(d.start, d.end)),
		["2024 . 1 . 2", "2025.3.4", "昭3 ・ 三 ・ 五", "2024年度"],
	);
});
