import assert from "node:assert/strict";
import { test } from "node:test";

test("reads positional digits and descending Japanese units without rounding damaged numbers", async () => {
	const api = await import("../src/analysis/printed-number.mts").catch(
		() => null,
	);
	assert(api);
	const read = api.printedNumber;
	assert.equal(read("２０２4"), 2024);
	assert.equal(read("二〇二四"), 2024);
	assert.equal(read("一九零八"), 1908);
	assert.equal(read("二千二十四"), 2024);
	assert.equal(read("千九百三十七"), 1937);
	assert.equal(read("十"), 10);
	assert.equal(read("百一"), 101);
	assert.equal(read("元"), null);
	assert.equal(read("〇"), 0);
	for (const s of [
		"",
		"1日",
		"15a",
		"０００００",
		"一二十",
		"廿",
		"十百",
		"十十",
		"十〇",
		"三百二二",
		"二千零百",
		"3.2",
		"一万",
		String.fromCodePoint(0x661),
	])
		assert.equal(read(s), null, s);
});
