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

test("bounds decompressed text and cancels incomplete or invalid responses", async () => {
	const { readData } = await import("../src/analysis/library.mts");
	const { gzipSync } = await import("node:zlib");
	assert.equal(typeof readData, "function");
	const packed = () =>
		new Response(gzipSync(JSON.stringify(["魚"])), {
			headers: { "content-type": "application/gzip" },
		});
	assert.deepEqual(await readData(packed(), 7), ["魚"]);
	await assert.rejects(readData(packed(), 6));
	await assert.rejects(readData(new Response("[]"), 10));
	await assert.rejects(readData(Response.json([], { status: 403 }), 10));
	const headers = { "content-type": "application/json" };
	await assert.rejects(
		readData(new Response(Uint8Array.of(34, 254, 34), { headers }), 10),
	);
	let stopped = false;
	const stream = new ReadableStream({
		pull(c) {
			c.enqueue(new Uint8Array(4));
		},
		cancel() {
			stopped = true;
		},
	});
	await assert.rejects(readData(new Response(stream, { headers }), 7));
	assert(stopped);
});
