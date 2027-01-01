import assert from "node:assert/strict";
import { test } from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

test("validates ratio batches before reading either version of a table", async () => {
	const book = "a".repeat(64),
		signal = new AbortController().signal,
		tool = "table_ratios";
	const schema = definitions.find((d) => d.name === tool)?.inputSchema;
	assert(schema);
	assert.deepEqual(schema.required, [
		"book",
		"ranges",
		"numerator",
		"denominator",
		"printed",
		"scale",
		"places",
		"rounding",
	]);
	const range = { page: 1, first: 1, last: 512 };
	const args = {
		book,
		ranges: [range],
		separator: "pipe",
		numerator: 3,
		denominator: 2,
		printed: 1,
		scale: 10000,
		places: 0,
		rounding: "truncate",
		take: 20,
	};
	let titles = 0,
		reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			titles++;
			return [{ id: book, title: "A", folder: "" }];
		},
		text: async () => {
			reads++;
			return {
				pages: [Array(512).fill("３３３３|三|１").join("\r\n")],
				originals: { 1: "三三三四|三|一" },
			};
		},
	};
	const call = (patch: object) => ({ tool, arguments: { ...args, ...patch } });
	const batch = (patch: object) =>
		execute(
			"analyze_batch",
			{ calls: [call({}), call(patch)] },
			source,
			signal,
		);
	for (const patch of [
		...schema.required.map((k) => ({ [k]: undefined })),
		{ numerator: 2 },
		{ denominator: 1 },
		{ printed: 3 },
		{ printed: 129 },
		{ numerator: 1.2 },
		{ denominator: 0 },
		{ scale: 0 },
		{ scale: 10001 },
		{ scale: "100" },
		{ places: -1 },
		{ places: 39 },
		{ rounding: "floor" },
		{ suffix: "人" },
		{ numeratorSuffix: "" },
		{ denominatorSuffix: "x" },
		{ printedSuffix: null },
		{ printedComma: "auto" },
		{ view: "invalid" },
		{ blanks: "zero" },
		{ ranges: [range, range] },
		{ ranges: [{ ...range, last: 513 }] },
		{ ranges: [{ ...range, firstColumn: 32000000 }] },
	]) {
		assert.deepEqual(await batch(patch), {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert.deepEqual([titles, reads], [0, 0]);
	const result = await batch({
		ranges: [{ ...range, last: 1 }],
		source: "original",
	});
	assert(result.ok, result.text);
	assert.deepEqual([titles, reads], [1, 1]);
	const {
		results: [{ result: current }, { result: original }],
	} = JSON.parse(result.text);
	assert.deepEqual(
		[current.total, current.matched, current.items.length, current.next],
		[512, 512, 20, 20],
	);
	assert.deepEqual(
		[original.pages[0].source, original.items[0].difference],
		["original", "-1"],
	);
	assert.notEqual(current.pages[0].digest, original.pages[0].digest);
	const invalid = await execute(
		tool,
		{ ...args, source: "original" },
		source,
		signal,
	);
	assert.deepEqual(invalid, { ok: false, text: "Check the tool arguments." });
});
