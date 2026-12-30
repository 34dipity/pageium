import assert from "node:assert/strict";
import { test } from "node:test";

test("dispatches named read operations and bounds output without reflecting private errors", async () => {
	const api = await import("../src/analysis/dispatch.mts").catch(() => null);
	assert(api);
	const id = "a".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "春", folder: "t" }],
		text: async () => ({ pages: ["春"] }),
	};
	const s = new AbortController().signal;
	const names = api.definitions.map((t) => t.name);
	assert.equal(new Set(names).size, names.length);
	assert(names.includes("read_page"));
	assert(names.includes("quality"));
	assert(api.definitions.every((t) => t.annotations.readOnlyHint));
	const call = (name: string, args: unknown) =>
		api.execute(name, args, source, s);
	const ok = await call("read_page", { book: id, page: 1 });
	assert(ok.ok);
	assert.equal(JSON.parse(ok.text).text, "春");
	assert.equal((await call("erase", {})).ok, false);
	assert.equal((await call("quality", { file: "secret" })).ok, false);
	source.books = async () => [{ id, title: "春".repeat(30000), folder: "" }];
	const large = await call("list_books", {});
	assert(!large.ok);
	assert(large.text.length < 256);
	source.books = async () => {
		throw new Error("secret");
	};
	const bad = await call("list_books", {});
	assert(!bad.ok);
	assert(!bad.text.includes("secret"));
});

test("tells the caller when the ranking query has no usable terms or too many", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const source = {
		base: "https://host/",
		books: async () => [],
		text: async () => null,
	};
	const signal = new AbortController().signal;
	for (const args of [
		{ query: "a", width: 5 },
		{
			query: Array.from({ length: 42 }, (_, i) =>
				String.fromCodePoint(0x4000 + i),
			).join(""),
			width: 2,
		},
		{ query: "海".repeat(2), width: 6 },
	]) {
		const result = await execute("rank_pages", args, source, signal);
		assert.deepEqual(result, { ok: false, text: "Check the tool arguments." });
	}
});

test("counts query length in code points across schema and phrase checks", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64),
		query = "𠮷".repeat(120);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "title", folder: "" }],
		text: async () => ({ pages: [query] }),
	};
	const call = (query: string) =>
		execute("concordance", { query }, source, new AbortController().signal);
	const result = await call(query);
	assert(result.ok);
	assert.equal(JSON.parse(result.text).hits[0].end, 240);
	for (const s of [`${query}a`, "\u200b", "\ud800"])
		assert.equal((await call(s)).text, "Check the tool arguments.");
});
