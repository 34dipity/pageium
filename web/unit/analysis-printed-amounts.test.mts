import assert from "node:assert/strict";
import { test } from "node:test";
import { amount, decimal } from "../src/analysis/table-amounts.mts";

test("reads explicit printed units and decimal middle dots without guessing", () => {
	const options = { suffix: "人", kanji: "units", negativeMark: "△" } as const;
	assert.equal(amount("十二人", "standard", options), amount("12", "standard"));
	assert.equal(amount("二人", "standard"), null);
	assert.equal(
		amount("△１、０２０人", "thousands", options),
		amount("-1020", "standard"),
	);
	for (const s of [
		"",
		"人",
		"二",
		"二名",
		"二人人",
		"二 人",
		"人二",
		"人二人",
		"△人",
		"十・二人",
		"1.2人。",
		"二\n人",
		"三〇・一人",
	])
		assert.equal(amount(s, "standard", options), null, s);
	assert.equal(
		amount("三世帯", "standard", { suffix: "世帯" }),
		amount("3", "standard"),
	);
	const rate = { suffix: "％", middleDot: "decimal" } as const;
	assert.equal(decimal(amount("三・二％", "standard", rate) ?? 0n), "3.2");
	assert.equal(
		amount("1、234・56％", "thousands", rate),
		amount("1234.56", "standard"),
	);
	assert.equal(
		amount("三・〇", "standard", { middleDot: "decimal" }),
		amount("3", "standard"),
	);
	assert.equal(amount("三・〇", "decimal"), null);
	assert.equal(amount("三・〇％", "standard", { suffix: "％" }), null);
	for (const s of [
		"三・二%",
		"三・二",
		"・２％",
		"一・％",
		"二・三・四％",
		"三・二.一％",
		"三、二・一％",
		"三･二％",
		"ー％",
	])
		assert.equal(amount(s, "decimal", rate), null, s);
	const limit = "9".repeat(39);
	assert.equal(
		amount(`${limit}％`, "standard", rate),
		amount(limit, "standard"),
	);
	assert.equal(amount(`${limit}0％`, "standard", rate), null);
});
