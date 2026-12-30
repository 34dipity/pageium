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

test("validates plain and compressed pages and preserves their source citations", async (t) => {
	const { Library } = await import("../src/analysis/library.mts");
	const { gzipSync } = await import("node:zlib");
	const library = new Library("http://127.0.0.1:5010/ndl/");
	const id = "b".repeat(64);
	const pages = ["原稿", "直した文"],
		originals = { "2": "直した□" };
	let response = Response.json({ pages, citations: [16, 19], originals });
	t.mock.method(globalThis, "fetch", async (url: URL) => {
		assert.equal(url.pathname, `/ndl/api/books/${id}/text`);
		return response;
	});
	const read = () => library.text(id, new AbortController().signal);
	assert.equal(typeof library.text, "function");
	assert.deepEqual(await read(), { pages, citations: [16, 19], originals });
	response = new Response(gzipSync(JSON.stringify({ pages, version: "pdf" })), {
		headers: { "Content-Type": "application/gzip" },
	});
	assert.deepEqual(await read(), { pages });
	for (const data of [
		{ pages },
		{ pages, citations: [2, 2] },
		{ pages, citations: [1] },
		{ pages, citations: [3, 4], originals: { "0": "word" } },
		{ pages: [123], citations: [1] },
	]) {
		response = Response.json(data);
		await assert.rejects(read());
	}
	response = new Response(null, { status: 404 });
	assert.equal(await read(), null);
	response = new Response(null, { status: 403 });
	await assert.rejects(read());
	await assert.rejects(library.text("../secret", new AbortController().signal));
});

test("rejects oversized pages and broken Unicode before building offsets", async (t) => {
	const { Library } = await import("../src/analysis/library.mts");
	const library = new Library("https://host/");
	const read = () => library.text("b".repeat(64), new AbortController().signal);
	let body: unknown;
	t.mock.method(globalThis, "fetch", async () => Response.json(body));
	for (const malformed of ["\udc00", "a".repeat(262145)]) {
		body = { pages: [malformed], citations: [11] };
		await assert.rejects(read());
		body = { pages: ["ok"], originals: { "1": malformed }, citations: [11] };
		await assert.rejects(read());
	}
	body = { pages: ["𠮷".repeat(131072)], citations: [3] };
	assert.equal((await read())?.pages[0]?.length, 262144);
});

test("distinguishes malformed and oversized responses from access failures", async (t) => {
	const { Library } = await import("../src/analysis/library.mts");
	const { execute } = await import("../src/analysis/dispatch.mts");
	const lib = new Library("https://private/");
	const call = () =>
		execute("list_books", {}, lib, new AbortController().signal);
	let response = new Response("private", { status: 403 });
	t.mock.method(globalThis, "fetch", async () => response);
	const denied = await call();
	response = new Response("private", {
		headers: { "Content-Type": "application/json" },
	});
	const invalid = await call();
	response = Response.json({ private: "x".repeat(4 * 1024 * 1024) });
	const large = await call();
	assert.match(denied.text, /access/);
	assert.match(invalid.text, /invalid/i);
	assert.match(large.text, /size limit/);
	for (const r of [denied, invalid, large]) {
		assert(!r.ok);
		assert(!r.text.includes("private"));
	}
});

test("explains a pending catalog and rejects malformed catalog and text records", async (t) => {
	const { Library } = await import("../src/analysis/library.mts");
	const { execute } = await import("../src/analysis/dispatch.mts");
	const source = new Library("https://private/");
	const id = "b".repeat(64);
	let payload: unknown = { status: "scanning" };
	t.mock.method(globalThis, "fetch", async (url: URL) =>
		Response.json(
			url.pathname === "/api/library"
				? payload
				: { pages: ["private"], citations: [] },
		),
	);
	const read = () =>
		execute("quality", {}, source, new AbortController().signal);
	assert.match((await read()).text, /scan/);
	payload = { status: "unavailable" };
	assert.match((await read()).text, /unavailable/);
	for (const folder of [null, "private"]) {
		payload = { status: "ready", books: [{ id, title: "private", folder }] };
		const r = await read();
		assert(!r.ok);
		assert.match(r.text, /invalid data/);
		assert(!r.text.includes("private"));
	}
});
