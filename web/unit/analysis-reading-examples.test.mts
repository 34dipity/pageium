import assert from "node:assert/strict";
import { test } from "node:test";

test("offers a read-only command for reading examples", async () => {
	const { definitions } = await import("../src/analysis/dispatch.mts");
	const example = definitions.find((d) => d.name === "reading_examples");
	assert(example?.annotations.readOnlyHint);
});

test("retrieves every cited example behind each alternative count", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "reading_examples",
		book = "c".repeat(64),
		missing = "a".repeat(64);
	const source = {
		base: "x/",
		books: async () => [
			{ id: book, title: "test", folder: "" },
			{ id: missing, title: "missing", folder: "" },
		],
		text: async (id: string) => {
			if (id === missing) return null;
			assert.equal(id, book);
			return {
				pages: [
					"が丘10通り。が丘に通り",
					"が丘に通り。が丘通り",
					"が丘に通り",
					"は丘10通り",
					"が丘通り",
					"別の頁",
				],
				originals: {
					1: "窓。か\u3099丘10通り。が丘10通り。が丘に通り",
					2: "か\u3099丘に通り。が丘通り",
					6: "が丘に通り",
				},
				citations: [11, 12, 13, 14, 15, 16],
			};
		},
	};
	let requests = 0;
	const call = (tool: string, args: object) =>
		execute(
			tool,
			args,
			{
				...source,
				books: () => {
					requests++;
					return source.books();
				},
			},
			new AbortController().signal,
		);
	const common = { reading: "10", source: "original" };
	const both = { ...common, left: "が丘", right: "通り" };
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	for (const input of [
		{ ...common },
		{ ...both, reading: "" },
		{ ...both, left: "" },
		{ ...both, left: "が" },
		{ ...both, left: "123" },
		{ ...both, left: "が丘の上へ" },
		{ ...both, right: "通\nり" },
		{ ...both, alternative: "計五文字分" },
		{ ...both, alternative: "12" },
		{ ...both, reading: "が", alternative: "か\u3099" },
		{ ...both, evidence: "other" },
		{ ...both, take: 21 },
	]) {
		const bad = await call(name, input);
		assert(!bad.ok);
		assert.match(bad.text, /arguments/);
	}
	assert.equal(requests, 0);
	assert(!(await call(name, { ...both, books: ["9".repeat(64)] })).ok);
	const run = async (args: object, tool = name) => {
		const result = await call(tool, args);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	};
	const summary = await run(common, "reading_alternatives");
	assert.equal(summary.total, 2);
	const first = await run({ ...both, take: 1 });
	assert.deepEqual([first.total, first.pages, first.next], [2, 1, 1]);
	assert.deepEqual(first.coverage.missing, [missing]);
	assert.deepEqual(first.items[0], summary.items[0].observed.sample);
	const second = await run({ ...both, take: 1, skip: first.next });
	assert(second.items[0].start > first.items[0].end);
	assert.equal(second.next, null);
	for (const item of summary.items) {
		const { count, pages, sample, form } = item.alternative;
		const data = await run({ ...both, alternative: form });
		assert.deepEqual([data.total, data.pages], [count, pages]);
		assert.deepEqual(data.items[0], sample);
		assert(
			data.items.every(
				(h: { match: string; page: number }) =>
					h.match === form && h.page !== 1,
			),
		);
	}
	const alt = await run({ ...both, alternative: "に" });
	assert.deepEqual(
		alt.items.map((h: { record: string; source: string }) => [
			h.record,
			h.source,
		]),
		[
			["x/pages/12", "original"],
			["x/pages/13", "current"],
			["x/pages/16", "original"],
		],
	);
	assert.equal(
		(await run({ ...both, evidence: "all", alternative: "に" })).total,
		4,
	);
	assert.equal(
		(await run({ ...both, alternative: "に", through: 3 })).total,
		2,
	);
	assert.equal((await run({ ...both, from: 2, alternative: "に" })).total, 0);
	const gap = await run({ ...both, alternative: "" });
	assert.deepEqual(
		[gap.total, gap.items[0].match, gap.items[0].start, gap.items[0].end],
		[2, "", 9, 9],
	);
});

test("skips pages without either complete phrase before segmenting reading examples", async (t) => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const { clusters } = await import("../src/analysis/pages.mts");
	const watch = t.mock.method(clusters, "segment");
	const id = "2".repeat(64);
	const unused = "が丘を見て10人が来た。丘。が。ば。".repeat(1000);
	const source = {
		base: "x/",
		books: async () => [{ id, title: "test", folder: "" }],
		text: async () => ({
			pages: [unused, "か\u309910丘", "か\u3099は\u3099丘"],
		}),
	};
	const result = await execute(
		"reading_examples",
		{ left: "が", reading: "10", right: "丘", alternative: "ば" },
		source,
		new AbortController().signal,
	);
	assert(result.ok, result.text);
	const { total, items } = JSON.parse(result.text);
	assert.equal(total, 1);
	assert.equal(items[0].match, "は\u3099");
	assert.equal(
		watch.mock.calls.filter((c) => c.arguments[0] === unused).length,
		0,
	);
});

test("returns no alternative without a literal context", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const result = await execute(
		"reading_examples",
		{ reading: "5", left: "海", right: "山", alternative: "と" },
		{
			base: "x/",
			books: async () => [{ id: "e".repeat(64), title: "test", folder: "" }],
			text: async () => ({ pages: ["海と山"] }),
		},
		new AbortController().signal,
	);
	assert(result.ok);
	assert.equal(JSON.parse(result.text).total, 0);
});
