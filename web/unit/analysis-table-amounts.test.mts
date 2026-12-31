import assert from "node:assert/strict";
import { test } from "node:test";
import { amount, decimal } from "../src/analysis/table-amounts.mts";

test("parses exact decimal amounts using the selected punctuation", () => {
	const value = (s: string) => amount(s, "standard");
	assert.equal(decimal(value("－１，２３４．００１０") ?? 0n), "-1234.001");
	assert.equal(decimal(value("−〇零.〇") ?? 1n), "0");
	assert.equal(decimal(value("一2.三４") ?? 0n), "12.34");
	assert.equal(amount("一、二三四", "thousands"), value("1234"));
	assert.equal(amount("一、二三四", "decimal"), value("1.234"));
	assert.equal(value("一、二三四"), null);
	assert.equal(amount("一、五", "thousands"), null);
	assert.equal(amount("1,234、567", "thousands"), null);
	const a = value("9007199254740993.1"),
		b = value("0.2");
	assert(a && b);
	assert.equal(decimal(a + b), "9007199254740993.3");
	const small = `0.${"0".repeat(37)}1`;
	assert.equal(decimal(value(small) ?? 0n), small);
	for (const s of [
		"",
		"－",
		"□",
		"1O1",
		"Ⅳ",
		"二十",
		"⑩",
		"10%",
		"１２ ３",
		"1,2,3",
		"2.153.75",
		"x1",
		"1e4",
		"1.",
		"2\n",
		"９".repeat(41),
	])
		assert.equal(value(s), null, s);
});

test("requires explicit conventions for kanji units and triangle signs", () => {
	const options = { kanji: "units", negativeMark: "△" } as const;
	for (const [form, expected] of [
		["十", "10"],
		["一〇", "10"],
		["－十一", "-11"],
		["＋百", "100"],
		["−一万一", "-10001"],
		["△一兆", "-1000000000000"],
		["△５,６７８．０１", "-5678.01"],
		["△零", "0"],
		["-2.5", "-2.5"],
	] as const) {
		const value = amount(form, "standard", options);
		assert.notEqual(value, null, form);
		assert.equal(decimal(value ?? 0n), expected, form);
	}
	for (const s of ["十", "△3", "▲3", "-十"])
		assert.equal(amount(s, "standard"), null);
	for (const s of [
		"▲3",
		"△",
		"△-5",
		"＋△7",
		"△＋一",
		"△０百",
		"△ 1",
		"△→2",
		"−-一",
		"△3、2",
		"△十.二",
		"△一万一万",
	])
		assert.equal(amount(s, "standard", options), null, s);
	assert.equal(
		amount("▲一、二", "decimal", { negativeMark: "▲" }),
		amount("-1.2", "standard"),
	);
	assert.equal(amount("▲十", "standard", { negativeMark: "▲" }), null);
	assert.equal(amount("△十", "standard", { kanji: "units" }), null);
});
