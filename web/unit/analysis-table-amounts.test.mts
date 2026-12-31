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
