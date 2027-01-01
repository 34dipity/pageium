import assert from "node:assert/strict";
import test from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

test("checks approximate queries before collecting either reading", async () => {
	const tool = "approximate_passages",
		book = "a".repeat(64);
	const schema = definitions.find((t) => t.name === tool)?.inputSchema;
	assert(schema);
	assert.deepEqual(schema.required, ["query"]);
	const long = `春${" ".repeat(510)}の朝`;
	let titles = 0,
		opened = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			titles++;
			return [{ id: book, title: "A", folder: "" }];
		},
		text: async () => {
			opened++;
			return {
				pages: ["春の朝", long, ""],
				originals: { 2: "春の晩", 3: "春の朝" },
			};
		},
	};
	const signal = new AbortController().signal;
	const args = { books: [book], from: 2, query: "春の朝" };
	const call = (patch: object) => ({ tool, arguments: { ...args, ...patch } });
	const batch = (patch: object) =>
		execute(
			"analyze_batch",
			{ calls: [call({}), call(patch)] },
			source,
			signal,
		);
	for (const patch of [
		{ source: "broken" },
		{ edits: 2 },
		{ edits: -1 },
		{ edits: 4 },
		{ edits: 1.1 },
		{ edits: "1" },
		{ query: "春　朝" },
		{ query: "㍿".repeat(31) },
		{ query: "\u200b" },
		{ through: 1 },
		{ limit: 1 },
	]) {
		assert.deepEqual(await batch(patch), {
			ok: false,
			text: "Check the tool arguments.",
		});
	}
	assert.deepEqual([titles, opened], [0, 0]);
	const reply = await batch({ source: "original" });
	assert(reply.ok, reply.text);
	assert.deepEqual([titles, opened], [1, 1]);
	const [{ result: a }, { result: b }] = JSON.parse(reply.text).results;
	assert.equal(a.coverage.selected, 2);
	assert.equal(a.total, 1);
	assert.equal(a.hits[0].match, null);
	assert.equal(a.hits[0].end, long.length);
	assert.equal(b.total, 2);
	assert.equal(b.hits[0].page, 3);
	assert.equal(b.hits[1].match, "春の晩");
	const exact = await execute(
		tool,
		{ ...args, edits: 0, query: "晩", source: "original" },
		source,
		signal,
	);
	assert(exact.ok, exact.text);
	assert.equal(JSON.parse(exact.text).exact, 1);
});

test("constrains a repeated phrase to a position in one reading", async () => {
	const tool = "approximate_passages",
		book = "b".repeat(64);
	const signal = new AbortController().signal;
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			reads++;
			return [{ id: book, title: "A", folder: "" }];
		},
		text: async () => ({
			pages: ["春の朝。春の朝"],
			originals: { 1: "春の朝。春の晩" },
		}),
	};
	const args = { query: "春の朝", books: [book], from: 1, through: 1, at: 6 };
	const find = (patch: object) =>
		execute(tool, { ...args, ...patch }, source, signal);
	const original = await find({ source: "original" });
	assert(original.ok);
	const hit = JSON.parse(original.text).hits[0];
	assert.equal(hit.match, "春の晩");
	assert.equal(hit.start, 4);
	assert.equal(JSON.parse((await find({ at: 0 })).text).hits[0].start, 0);
	assert.equal(JSON.parse((await find({ at: 7 })).text).total, 0);
	const before = reads;
	for (const change of [
		{ at: -1 },
		{ at: 3.3 },
		{ at: 32000000 },
		{ books: undefined },
		{ books: [book, "c".repeat(64)] },
		{ through: 2 },
	]) {
		assert.equal((await find(change)).ok, false);
	}
	assert.equal(reads, before);
});
