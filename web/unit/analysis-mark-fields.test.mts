import assert from "node:assert/strict";
import { test } from "node:test";

test("requires literal marks and one complete Japanese letter per side", async () => {
	const api = await import("../src/analysis/mark-fields.mts").catch(() => null);
	assert(api);
	for (const s of [
		"か",
		"か\u3099",
		"ハ\u309a",
		"𠮷",
		"々",
		"ー",
		"時\u{e0101}",
		"ｶﾞ",
	])
		assert(api.letter.accepts(s));
	for (const s of [
		"",
		"\u3099",
		"かき",
		"ぁ\n",
		"海。",
		"サ1",
		"a",
		"亜\u200d",
		"\ud800",
		1,
		null,
	])
		assert(!api.letter.accepts(s));
	for (const s of [
		"」",
		"（",
		"1",
		"１",
		"。",
		".",
		"」0",
		"..?",
		"・",
		"*",
		"+",
		"!",
		"([12",
	])
		assert(api.mark.accepts(s));
	for (const s of [
		"",
		"abc",
		"0日",
		"-\n",
		"// ",
		"\u200b",
		"12345",
		"😀",
		"\udfff",
		0,
		undefined,
	])
		assert(!api.mark.accepts(s));
	const test = (field: typeof api.letter, value: string) =>
		new RegExp(String(field.schema.pattern), "u").test(value);
	assert(test(api.letter, "𠮷"));
	assert(!test(api.mark, "字"));
	assert(!test(api.letter, "、"));
	assert(test(api.mark, "。」"));
});
