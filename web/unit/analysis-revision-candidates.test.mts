import assert from "node:assert/strict";
import { test } from "node:test";

test("cite other pages and evaluate against the exact edit after ranking", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "revision_candidates";
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	const id = "f".repeat(64),
		input = "今年0海辺",
		fixed = "今年の海辺";
	const long = `今年${"字".repeat(200)}海辺`;
	const source = {
		base: "https://host/",
		books: async () => [{ id, folder: "", title: "T" }],
		text: async () => ({
			pages: [fixed, fixed, fixed, input, input, "今年を海辺", long],
			originals: {
				1: input,
				2: input,
				3: input,
				4: `前${input}`,
				6: input,
				7: input,
			},
			citations: [6, 7, 8, 9, 10, 11, 12],
		}),
	};
	async function run(args: object) {
		const r = await execute(name, args, source, new AbortController().signal);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const now = await run({ take: 1 });
	assert.deepEqual(
		[
			now.indexed,
			now.coarse,
			now.targets,
			now.total,
			now.pages,
			now.next,
			now.sameEdit,
		],
		[4, 1, 7, 2, 2, 1, null],
	);
	const [a] = now.items;
	assert.deepEqual(
		[
			a.target.page,
			a.target.start,
			a.target.end,
			a.target.match,
			a.target.source,
			a.target.record,
		],
		[4, 2, 3, "0", "current", "https://host/pages/9"],
	);
	assert.deepEqual(
		[a.output, a.pages, a.count, a.competing, a.left, a.right, a.sameEdit],
		["の", 3, 3, 1, "今年", "海辺", null],
	);
	assert.deepEqual(
		[a.sample.page, a.sample.original.match, a.sample.current.match],
		[1, "0", "の"],
	);
	assert.equal((await run({ skip: 1 })).items[0].target.page, 5);
	assert.equal((await run({ target: "unreviewed" })).total, 1);
	const replay = await run({ target: "original" });
	assert.deepEqual([replay.total, replay.sameEdit, replay.targets], [5, 3, 5]);
	const last = replay.items.at(-1);
	assert.deepEqual(
		[
			last.target.source,
			last.pages,
			last.target.page,
			last.sample.page,
			last.sameEdit,
		],
		["original", 2, 3, 1, true],
	);
	assert.equal((await run({ from: 3, through: 5 })).total, 0);
	assert.equal((await run({ from: 3, through: 5, minPages: 1 })).total, 2);
});

test("reject invalid searches before reading any books", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	let calls = 0;
	const signal = new AbortController().signal;
	const source = {
		base: "https://host/",
		books: async () => {
			calls++;
			return [];
		},
		text: async () => null,
	};
	for (const args of [
		{ width: 0 },
		{ width: 5 },
		{ kind: "rewrite" },
		{ target: "raw" },
		{ evidence: "all" },
		{ minPages: 0 },
		{ minPages: 2.5 },
		{ from: 2, through: 1 },
		{ take: 21 },
		{ book: "b" },
	]) {
		const r = await execute("revision_candidates", args, source, signal);
		assert(!r.ok);
		assert.match(r.text, /arguments/u);
	}
	assert.equal(calls, 0);
});
