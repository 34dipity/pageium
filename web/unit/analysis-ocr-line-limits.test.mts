import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("bounds both inputs and preserves complete ranges beyond the display limit", async () => {
	const book = "b".repeat(64);
	const shared = "地図を持って歩いた。\n静かな夜が明けた。\n";
	const line = "心".repeat(504).concat("春夏秋冬と朝日を受けて散る花。");
	const other = line.replace("春夏秋冬", "春と秋");
	const longPage = "雪".repeat(21846);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "Sky", folder: "" }],
		text: async () => ({
			pages: [shared.concat(line), longPage, "ab\n".repeat(513)],
		}),
	};
	function run(page: number, text: string) {
		return execute(
			"ocr_line_differences",
			{ book, page, reading: { engine: "one", text } },
			source,
			new AbortController().signal,
		);
	}
	const result = await run(1, shared.concat(other));
	assert(result.ok, result.text);
	const pair = JSON.parse(result.text).items[0];
	for (const [row, expected] of [
		[pair.page, line],
		[pair.reading, other],
	] as const) {
		assert.equal(row.text, null);
		assert.equal(row.end - row.start, expected.length);
	}
	assert.match((await run(2, shared)).text, /64 KiB/u);
	assert.match((await run(3, shared)).text, /512 lines/u);
	assert.match(
		(await run(1, shared.concat("\n".repeat(511)))).text,
		/512 lines/u,
	);
	assert.equal((await run(1, shared.concat("\n".repeat(510)))).ok, true);
	const dense = Array.from({ length: 510 }, (_, i) =>
		"ab".repeat(12).concat(String(i)),
	);
	const ambiguity = await run(1, shared.concat(dense.join("\n")));
	assert(ambiguity.ok, ambiguity.text);
	assert.equal(JSON.parse(ambiguity.text).total, 0);
});
