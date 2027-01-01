import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("traces the original wrapped examples and excludes only matching layouts", async () => {
	const id = "e".repeat(64);
	const original = "🌾か\u3099丘\r\n10通り。が丘に通り";
	const pages = [
		"校正後",
		"が丘10通り。が丘に通り",
		"が丘に通り",
		"が丘\nに通り",
		"が丘10\n通り。が丘10通り。が丘に通り",
	];
	const source = {
		base: "x/",
		books: async () => [{ id, title: "test", folder: "" }],
		text: async () => ({
			pages,
			originals: { 1: original },
			citations: [1, 2, 3, 4, 5],
		}),
	};
	const common = { reading: "10", source: "original", layout: "wrapped" };
	const args = { ...common, left: "が丘", right: "通り" };
	const run = async (name: string, fields: object) => {
		const result = await execute(
			name,
			fields,
			source,
			new AbortController().signal,
		);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	};

	const check = (extra: object = {}) =>
		run("reading_examples", { ...args, ...extra });
	const first = await check({ take: 1 });
	assert.deepEqual([first.total, first.pages, first.next], [2, 2, 1]);
	const sample = first.items[0];
	assert.deepEqual(
		[sample.page, sample.from, sample.start, sample.end, sample.to],
		[1, 2, 7, 9, 11],
	);
	assert.equal(original.slice(sample.from, sample.to), "か\u3099丘\r\n10通り");
	assert.equal(sample.match, "10");
	assert.equal(sample.source, "original");
	assert.equal((await check({ source: "current" })).total, 1);
	assert.equal((await check({ skip: 1 })).items[0].page, 5);
	const alt = { alternative: "に" };
	const citations = (result: { items: { page: number }[] }) =>
		result.items.map((h) => h.page);
	assert.deepEqual(citations(await check(alt)), [2, 3]);
	assert.deepEqual(citations(await check({ ...alt, layout: "all" })), [3]);
	assert.deepEqual(
		citations(await check({ ...alt, layout: "inline" })),
		[1, 3],
	);
	assert.deepEqual(
		citations(await check({ ...alt, evidence: "all" })),
		[1, 2, 3, 5],
	);
	assert.equal(
		(await check({ ...alt, source: "current", through: 3 })).total,
		0,
	);
});
