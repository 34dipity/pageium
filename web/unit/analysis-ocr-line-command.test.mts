import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("paginates in page order and rejects invalid comparisons before reading the library", async () => {
	const book = "a".repeat(64);
	const shared = ["朝日のなかで歩く。", "雪解けをじっと待つ。"];
	const page = [
		...shared,
		"窓を開けて空を見上げる",
		"床に座って本を読む",
		"海が遠くに見えてきた",
	].join("\n");
	const text = [
		"海が向こうに見えてきた",
		"床に座って本を読んだ",
		"窓を開けて星空を見上げる",
		...shared,
	].join("\r");
	const tool = "ocr_line_differences",
		reading = { engine: "scan-2", text };
	const args = { book, page: 1, reading };
	let opened = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			opened++;
			return [{ id: book, title: "Rain", folder: "" }];
		},
		text: async () => ({ pages: [page] }),
	};
	function run(...params: object[]) {
		const calls = params.map((p) => ({ tool, arguments: { ...args, ...p } }));
		return execute(
			"analyze_batch",
			{ calls },
			source,
			new AbortController().signal,
		);
	}
	for (const bad of [
		{ reading: { ...reading, engine: "" } },
		{ reading: { ...reading, text: " " } },
		{ reading: { ...reading, path: "file" } },
		{ reading: [reading] },
		{ reading: { ...reading, text: "雪".repeat(16385) } },
		{ write: true },
		{ take: 21 },
		{ skip: -1 },
		{ source: "alternate" },
		{ page: 0 },
	]) {
		assert.deepEqual(await run({}, bad), {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert.equal(opened, 0);
	const result = await run({}, { take: 2 }, { skip: 2 }, { skip: 3 });
	assert(result.ok, result.text);
	const [all, first, last, empty] = JSON.parse(result.text).results.map(
		(r: { result: object }) => r.result,
	);
	assert.equal(all.total, 3);
	assert.equal(first.next, 2);
	assert.equal(last.next, null);
	assert.equal(empty.items.length, 0);
	assert.deepEqual([...first.items, ...last.items], all.items);
	assert.deepEqual(
		all.items.map((p: { reading: { line: number } }) => p.reading.line),
		[3, 2, 1],
	);
	const missing = await run({ source: "original" });
	assert.equal(missing.ok, false);
	assert.match(missing.text, /no separate imported reading/u);
});
