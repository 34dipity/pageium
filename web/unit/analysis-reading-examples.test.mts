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
});
