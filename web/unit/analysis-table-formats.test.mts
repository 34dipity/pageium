import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("preserves default number rules and checks options before reading a book", async () => {
	const book = "2".repeat(64);
	let calls = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			calls++;
			return [{ id: book, title: "B", folder: "" }];
		},
		text: async () => ({ pages: ["十　△5　五\n一〇　−5　五\n△　▲　十"] }),
	};
	const run = (o: object) =>
		execute(
			"table_totals",
			{
				book,
				page: 1,
				lines: [1, 2, 3],
				columns: [1, 2, 3],
				blanks: "zero",
				...o,
			},
			source,
			new AbortController().signal,
		);
	for (const bad of [
		{ negativeMark: "both" },
		{ negativeMark: "-" },
		{ negativeMark: 1 },
		{ kanji: "infer" },
		{ kanji: null },
	]) {
		const out = await run(bad);
		assert(!out.ok);
		assert.match(out.text, /arguments/u);
	}
	assert.equal(calls, 0);
	for (const [options, expected] of [
		[{}, null],
		[{ kanji: "units" }, null],
		[{ negativeMark: "△" }, null],
		[{ kanji: "units", negativeMark: "▲" }, null],
		[{ kanji: "units", negativeMark: "△" }, "5"],
	] as const) {
		const result = await run(options);
		assert(result.ok, result.text);
		const { series, negativeMark, kanji } = JSON.parse(result.text);
		assert.equal(kanji, Reflect.get(options, "kanji") ?? "digits");
		assert.equal(negativeMark, Reflect.get(options, "negativeMark") ?? "none");
		assert.equal(series[0].sum, expected);
		assert.equal(series[1].status, "balanced");
		assert.equal(series[2].status, "incomplete");
		assert.equal(series[2].cells[0].assumedZero, false);
	}
});
