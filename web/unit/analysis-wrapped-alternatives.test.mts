import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("matches grouped readings to every citation in the selected layout", async () => {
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

	const summary = (extra: object = {}) =>
		run("reading_alternatives", { ...common, gap: 1, minPages: 1, ...extra });
	const filter = { reading: "10", source: "original", gap: 1, minPages: 1 };
	assert.deepEqual(
		await summary({ layout: "inline" }),
		await run("reading_alternatives", filter),
	);
	for (const [layout, count, pages, forms] of [
		["wrapped", 2, 2, 2],
		["inline", 2, 2, 2],
		["all", 4, 3, 1],
	] as const) {
		const grouped = await summary({ layout });
		assert.deepEqual(
			[grouped.occurrences, grouped.pages, grouped.contexts, grouped.total],
			[count, pages, 1, 1],
		);
		const { observed, alternative } = grouped.items[0];
		assert.deepEqual(
			[observed.form, observed.count, observed.pages],
			["10", count, pages],
		);
		assert.deepEqual(
			[alternative.form, alternative.count, alternative.pages],
			["に", forms, forms],
		);
		for (const row of [observed, alternative]) {
			const item = row === observed ? {} : { alternative: row.form };
			const hits = await run("reading_examples", { ...args, layout, ...item });
			assert.deepEqual([hits.total, hits.pages], [row.count, row.pages]);
			assert.deepEqual(hits.items[0], row.sample);
		}
	}
	for (const [name, fields] of [
		["digit_contexts", {}],
		["reading_alternatives", common],
		["reading_examples", args],
	] as const) {
		for (const layout of [null, 1, false, {}, "", "both"]) {
			const result = await execute(
				name,
				{ ...fields, layout },
				{ ...source, books: async () => assert.fail("unexpected read") },
				new AbortController().signal,
			);
			assert(!result.ok);
			assert.match(result.text, /arguments/);
		}
	}
});
