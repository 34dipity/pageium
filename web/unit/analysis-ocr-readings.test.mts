import assert from "node:assert/strict";
import { test } from "node:test";

test("requires two to four named readings before opening the catalog", async () => {
	const api = await import("../src/analysis/ocr-readings.mts").catch(
		() => null,
	);
	assert(api);
	const { accepts, schema } = api.readings;
	const a = { engine: "paper-1", text: "朝" },
		b = { engine: "b", text: "春" };
	const c = { engine: "c".repeat(32), text: "𠮷".repeat(16384) };
	assert(accepts([a, b]));
	assert(accepts([a, b, c, { engine: "d", text: "春" }]));
	assert.equal(schema.maxItems, 4);
	assert.equal(schema.minItems, 2);
	for (const bad of [
		null,
		0,
		{},
		[],
		[a],
		[a, b, c, a, b],
		[a, { ...a, text: "秋" }],
		[a, null],
		[a, "紙"],
		[a, { ...b, path: "scan" }],
		[a, {}],
		[a, { engine: "b" }],
		[a, { text: "b" }],
		Array(2),
	])
		assert(!accepts(bad));
	for (const engine of [
		"",
		0,
		"x".repeat(33),
		"B",
		"4x",
		"a/",
		"x\n",
		" b",
		"b b",
		"あ",
	])
		assert(!accepts([a, { ...b, engine }]));
	for (const text of [
		"",
		0,
		" \u200b\n",
		"\ud800",
		`${c.text}a`,
		"i".repeat(32769),
	])
		assert(!accepts([a, { ...b, text }]));
});

test("validates a single OCR reading with the same limits as a comparison", async () => {
	const { singleReading } = await import("../src/analysis/ocr-readings.mts");
	assert(singleReading);
	const valid = { engine: "left", text: "😀".repeat(16384) };
	assert(singleReading.accepts(valid));
	assert.deepEqual(singleReading.schema.required, ["engine", "text"]);
	for (const value of [
		{ ...valid, extra: false },
		{ ...valid, engine: "bad name" },
		{ ...valid, text: "\udc00" },
		{ ...valid, text: " \u200B" },
		{ ...valid, text: `${valid.text}a` },
		null,
		[],
		42,
	])
		assert(!singleReading.accepts(value));
});
