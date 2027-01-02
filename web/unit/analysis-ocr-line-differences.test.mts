import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("cites each side of a moved line in the selected reading", async () => {
	const book = "e".repeat(64),
		top = "冷たい風が吹いた。",
		bottom = "雨はまだやまない。";
	const short = "　か\u3099らすの𠮷野さん";
	const long = "がらすの向こうの𠮷野さん";
	const original = [top, "", short, bottom].join("\r\n");
	const text = [bottom, long, top].join("\u2029");
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "Rain", folder: "" }],
		text: async () => ({
			pages: [text],
			originals: { 1: original },
			citations: [50],
		}),
	};
	const signal = new AbortController().signal;
	async function run(sourceName: string) {
		const args = {
			book,
			page: 1,
			source: sourceName,
			reading: { engine: "scan", text },
		};
		const result = await execute("ocr_line_differences", args, source, signal);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	}
	assert.equal((await run("current")).total, 0);
	const hit = await run("original");
	assert.equal(hit.record, "https://host/pages/50");
	assert.equal(hit.sharedLines, 2);
	assert.equal(hit.engine, "scan");
	assert.equal(hit.total, 1);
	assert.equal(hit.source, "original");
	const pair = hit.items[0];
	assert(pair.inside);
	assert.equal(pair.page.line, 3);
	assert.equal(pair.reading.line, 2);
	for (const [row, raw, value] of [
		[pair.page, original, short],
		[pair.reading, text, long],
	] as const) {
		assert.equal(row.text, value);
		assert.equal(raw.slice(row.start, row.end), value);
	}
});
