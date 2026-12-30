import assert from "node:assert/strict";
import { test } from "node:test";

test("reads fresh visible book identifiers under the configured library path", async (t) => {
	const api = await import("../src/analysis/library.mts").catch(() => null);
	assert(api);
	for (const url of [
		"file:///books",
		"http://example.org",
		"https://u:p@host",
		"https://host?q=x",
		"https://host/#folder",
	])
		assert.throws(() => new api.Library(url));
	const id = "a".repeat(64);
	const book = { id, title: "Notes", folder: "Audio" };
	let books: unknown[] = [{ ...book, progress: { page: 3, total: 8 } }];
	t.mock.method(globalThis, "fetch", async (url: URL, opts: RequestInit) => {
		assert.equal(url.href, "https://example.org/collection/api/library");
		assert.equal(opts.redirect, "error");
		assert.equal(opts.cache, "no-store");
		return Response.json({ status: "ready", books });
	});
	const lib = new api.Library("https://example.org/collection");
	const signal = new AbortController().signal;
	assert.deepEqual(await lib.books(signal), [book]);
	books = [];
	assert.deepEqual(await lib.books(signal), []);
	for (books of [[book, book], [{ ...book, id: "../other" }], [null]])
		await assert.rejects(lib.books(signal));
});
