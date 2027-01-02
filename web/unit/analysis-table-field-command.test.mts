import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("validates both column selections before opening a book in a batch", async () => {
	const tool = "table_field_matches",
		book = "b".repeat(64);
	const s = new AbortController().signal;
	let lists = 0,
		loads = 0,
		visible = true;
	const source = {
		base: "https://host/",
		books: async () => {
			lists++;
			return visible ? [{ id: book, title: "scan", folder: "" }] : [];
		},
		text: async (id: string) => {
			assert.equal(id, book);
			loads++;
			return { pages: ["□月　白月\n□海　青海", "雲月　星月\n雨　春月"] };
		},
	};
	const range = { page: 1, first: 1, last: 2 };
	const target = { column: 1, ranges: [range] },
		reference = { column: 2, ranges: [range, { ...range, page: 2 }] };
	const args = { book, target, reference };
	const run = (changes: object = {}) =>
		execute(tool, { ...args, ...changes }, source, s);
	const batch = (changes: object) =>
		execute(
			"analyze_batch",
			{
				calls: [
					{ tool, arguments: args },
					{ tool, arguments: { ...args, ...changes } },
				],
			},
			source,
			s,
		);
	for (const bad of [
		{ path: "x" },
		{ book: "a" },
		{ source: "all" },
		{ separator: "comma" },
		{ target: null },
		{ reference: [] },
		{ spaces: "remove" },
		{ evidence: "self" },
		{ view: "matched" },
		{ take: 21 },
		{ skip: -1 },
		{ target: { ...target, column: 0 } },
		{ reference: { ...reference, column: 1.4 } },
		{ reference: { ...reference, file: "x" } },
		{ target: { ...target, ranges: [{ ...range, folder: "x" }] } },
		{ target: { ...target, ranges: [{ ...range, last: 513 }] } },
		{ reference: { ...reference, ranges: [{ ...range, last: 1025 }] } },
		{ target: { ...target, ranges: [range, range] } },
		{ reference: { ...reference, ranges: [{ ...range, page: 2 }, range] } },
	]) {
		assert.deepEqual(await batch(bad), {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert(!(await execute(tool, args, source, AbortSignal.abort())).ok);
	assert.equal(lists, 0);
	assert.equal(loads, 0);
	const pair = await batch({ evidence: "all" });
	assert(pair.ok, pair.text);
	assert.equal(lists, 1);
	assert.equal(loads, 1);
	const [other, all] = JSON.parse(pair.text).results;
	assert.equal(other.result.total, 3);
	assert.deepEqual(other.result.counts, {
		multiple: 1,
		single: 0,
		unmatched: 1,
	});
	assert.equal(all.result.total, 4);
	assert.deepEqual(all.result.counts, { multiple: 1, single: 1, unmatched: 0 });
	assert.equal(all.result.items[0].match.page, 1);
	assert.match(
		(await run({ target: { ...target, ranges: [{ ...range, page: 3 }] } }))
			.text,
		/page number/u,
	);
	assert.match(
		(
			await run({
				reference: { ...reference, ranges: [{ ...range, last: 3 }] },
			})
		).text,
		/arguments/u,
	);
	assert.match((await run({ source: "original" })).text, /imported/u);
	const prior = loads;
	visible = false;
	assert.match((await run()).text, /visible catalog/u);
	assert.equal(loads, prior);
});
