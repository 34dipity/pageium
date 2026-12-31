import assert from "node:assert/strict";
import { test } from "node:test";

test("prepares every analysis before reading and returns ordered results", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "1".repeat(64);
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			reads++;
			return [{ id: book, title: "本", folder: "" }];
		},
		text: async () => ({ pages: ["春"], citations: [8] }),
	};
	const call = (calls: unknown) =>
		execute("analyze_batch", { calls }, source, new AbortController().signal);
	const page = { tool: "read_page", arguments: { book, page: 1 } };
	const find = { tool: "concordance", arguments: { query: "春" } };
	for (const bad of [
		null,
		[],
		Array(7).fill(page),
		[page, null],
		[page, { ...find, extra: 1 }],
		[page, { tool: "quality" }],
		[page, { tool: "unknown", arguments: {} }],
		[page, { tool: "analyze_batch", arguments: { calls: [find] } }],
		[page, { ...find, arguments: { query: "春", from: 4, through: 2 } }],
	]) {
		const result = await call(bad);
		assert(!result.ok);
	}
	assert.equal(reads, 0);
	const result = await call([page, find, page]);
	assert(result.ok);
	const { results } = JSON.parse(result.text);
	assert.equal(reads, 1);
	assert.deepEqual(
		results.map((r: { tool: string }) => r.tool),
		[page.tool, find.tool, page.tool],
	);
	assert.equal(results[0].result.record, "https://host/pages/8");
	assert.equal(results[1].result.hits[0].end, 1);
	assert.deepEqual(results[0], results[2]);
});

test("stops reading as soon as the combined response exceeds the byte limit", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const books = ["a", "b", "c", "d"].map((c) => c.repeat(64));
	const seen: string[] = [];
	const source = {
		base: "https://host/",
		books: async () => books.map((id) => ({ id, title: "本", folder: "" })),
		text: async (id: string) => {
			seen.push(id);
			return { pages: ["春".repeat(8000)] };
		},
	};
	const calls = books.map((book) => ({
		tool: "read_page",
		arguments: { book, page: 1, size: 8000 },
	}));
	const signal = new AbortController().signal;
	const reply = await execute("analyze_batch", { calls }, source, signal);
	assert(!reply.ok);
	assert.match(reply.text, /64 KiB/);
	assert(!reply.text.includes("春"));
	assert.deepEqual(seen, books.slice(0, 3));
	assert(
		(
			await execute(
				"analyze_batch",
				{ calls: calls.slice(0, 2) },
				source,
				signal,
			)
		).ok,
	);
});
