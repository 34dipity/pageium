import assert from "node:assert/strict";
import { test } from "node:test";
import {
	getBook,
	getLibrary,
	getPassages,
	previewUrl,
	rescanLibrary,
	savePosition,
} from "../src/api.ts";

test("keeps catalog requests under the current library path", async (t) => {
	const address = "https://example.org/collection/#folder=";
	const paths: string[] = [];
	t.mock.method(globalThis, "fetch", async (input: string) => {
		paths.push(new URL(input, address).pathname);
		return new Response(null, { status: 404 });
	});
	const id = "a".repeat(64);
	const signal = new AbortController().signal;
	const scope = { folder: "", query: "paper" };
	await assert.rejects(getLibrary(1, scope, signal));
	await assert.rejects(getPassages(1, scope, signal));
	await assert.rejects(rescanLibrary());
	assert.deepEqual(await getBook(id, signal), { status: "unavailable" });
	await assert.rejects(savePosition(id, { page: 1, total: 2 }));
	paths.push(new URL(previewUrl(id, 1), address).pathname);
	assert.deepEqual(paths, [
		"/collection/api/library",
		"/collection/api/library/passages",
		"/collection/api/library/scan",
		`/collection/api/books/${id}`,
		`/collection/api/books/${id}/progress`,
		`/collection/api/books/${id}/preview/1`,
	]);
});

test("recognizes a hosted catalog and validates every scan reference", async (t) => {
	const id = "a".repeat(64);
	const book = {
		id,
		title: "Book",
		folder: "",
		folder_id: "",
		progress: null,
		duplicate_title: false,
	};
	const status = "ready";
	const directory = { folders: [], total_folders: 0, path: [], resume: null };
	let result: unknown = {
		status,
		managed: true,
		books: [book],
		directory,
		recent: null,
		revision: id,
		page: 1,
		pages: 1,
		total: 1,
	};
	t.mock.method(globalThis, "fetch", async () => Response.json(result));
	const signal = new AbortController().signal;
	const library = await getLibrary(1, { query: "", folder: "" }, signal);
	assert.equal("managed" in library && library.managed, true);
	const sheets = [
		{ part: 2, page: 7, citation: 12 },
		{ part: 5, page: 1, citation: 13 },
	];
	result = { status, book: { ...book, sheets } };
	assert.deepEqual(await getBook(id, signal), result);
	for (const invalid of [
		[],
		[null],
		[{ part: 1, page: 0, citation: 12 }],
		[{ ...sheets[0], part: "../elsewhere" }],
	]) {
		result = { status, book: { ...book, sheets: invalid } };
		await assert.rejects(getBook(id, signal));
	}
});

test("checks page text against the PDF version or the host citations", async (t) => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.getPageText, "function");
	const id = "a".repeat(64);
	const pages = ["one", "two"];
	const citations = [32, 14];
	const hosted = { pages, citations };
	const local = { version: "1", pages, originals: { "1": "ore" } };
	const { gzipSync } = await import("node:zlib");
	const signal = new AbortController().signal;
	let response = Response.json(hosted);
	t.mock.method(globalThis, "fetch", async () => response.clone());
	const read = (expected: number | number[] | undefined) =>
		api.getPageText(id, expected, "1", signal);
	assert.deepEqual(await read(citations), hosted);
	assert.deepEqual(await read(undefined), hosted);
	assert.equal(await read([14, 32]), null);
	assert.equal(await read(2), null);
	for (const invalid of [[0, 2], [32], [12, 12]]) {
		response = Response.json({ pages, citations: invalid });
		assert.equal(await read(undefined), null);
	}
	function compressed(value: unknown) {
		return new Response(new Uint8Array(gzipSync(JSON.stringify(value))), {
			headers: { "content-type": "application/gzip" },
		});
	}
	response = compressed(local);
	assert.deepEqual(await read(2), local);
	assert.equal(await read(3), null);
	assert.equal(await read(undefined), null);
	response = compressed({ ...local, version: "2" });
	assert.equal(await read(2), null);
	response = compressed({ ...local, originals: { 3: "lost" } });
	assert.equal(await read(2), null);
});

test("retries missing hosted text without opening PDF parts", async (t) => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.bookText, "function");
	let count = 0;
	t.mock.method(globalThis, "fetch", async () =>
		++count === 1
			? new Response(null, { status: 503 })
			: Response.json({ pages: ["one"], citations: [2] }),
	);
	const load = api.bookText(
		"a".repeat(64),
		[2],
		"1",
		new AbortController().signal,
	);
	assert.equal(count, 0);
	await assert.rejects(load());
	const [a, b] = await Promise.all([load(), load()]);
	assert.deepEqual(a?.pages, ["one"]);
	assert.equal(a, b);
	assert.equal(await load(), a);
	assert.equal(count, 2);
});

test("binds a volume position to the original scan citation", async (t) => {
	const writes: unknown[] = [];
	t.mock.method(
		globalThis,
		"fetch",
		async (_url: string, options: RequestInit) => {
			writes.push(JSON.parse(String(options.body)));
			return new Response(null, { status: 204 });
		},
	);
	const sheets = [
		{ page: 4, part: 3, citation: 7 },
		{ page: 1, part: 8, citation: 8 },
	];
	const position = { page: 2, total: 2 };
	const id = "a".repeat(64);
	await savePosition(id, position);
	await savePosition(id, position, sheets);
	assert.deepEqual(writes, [position, { ...position, citation: 8 }]);
	await assert.rejects(savePosition(id, position, sheets.slice(1)));
	assert.equal(writes.length, 2);
});

test("maps reviewed matches to the original PDF glyphs without shifting highlights", async () => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.sourceMatch, "function");
	const data = {
		pages: ["先頭\n本文です", "始め正しい"],
		originals: { "1": "先頭\n欠落本文です", "2": "始め�しい" },
	};
	const match = { start: 2, length: 2 };
	assert.deepEqual(api.sourceMatch(data, 1, match), { start: 4, length: 2 });
	assert.deepEqual(api.sourceMatch(data, 1, { start: 0, length: 2 }), {
		start: 0,
		length: 2,
	});
	assert.equal(api.sourceMatch(data, 1, { start: 1, length: 3 }), null);
	assert.deepEqual(api.sourceMatch(data, 2, match), match);
	assert.equal(
		api.sourceMatch({ pages: ["本文"], citations: [4] }, 1, match),
		null,
	);
	assert.deepEqual(api.sourceMatch(null, 1, match), match);
});

test("shows matches and their original readings across printed lines", async () => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.transcript, "function");
	const data = { pages: ["a\nbc\nd"], originals: { "1": "a\n□c\nd" } };
	const match = { start: 1, length: 2 };
	assert.deepEqual(api.transcript(data, 1, match), {
		before: "a\n",
		match: "bc",
		after: "\nd",
		original: "a\n□c\nd",
		citation: undefined,
	});
	assert.deepEqual(
		api.transcript({ ...data, citations: [5] }, 1, { start: 0, length: 2 }),
		{
			before: "",
			match: "a\nb",
			after: "c\nd",
			original: "a\n□c\nd",
			citation: 5,
		},
	);
	assert.equal(api.transcript(data, 2, null), null);
	assert.equal(api.transcript(data, 1, null)?.before, data.pages[0]);
});

test("loads a single page on demand and ignores a closed reading", async () => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.readPage, "function");
	let calls = 0;
	const fromPDF = async () => {
		calls++;
		return [
			{ str: "A", hasEOL: true },
			{ type: "beginMarkedContent" },
			{ str: "B" },
		];
	};
	const c = new AbortController();
	const book = { pages: ["one", "two"] };
	const prepared = await api.readPage(2, async () => book, fromPDF, c.signal);
	assert.equal(prepared.before, "two");
	assert.equal(calls, 0);
	const local = await api.readPage(2, async () => null, fromPDF, c.signal);
	assert.equal(local.before, "A\nB");
	await assert.rejects(api.readPage(3, async () => book, fromPDF, c.signal));
	const loading = api.readPage(1, async () => null, fromPDF, c.signal);
	c.abort();
	await assert.rejects(loading);
	assert.equal(calls, 1);
});

test("prevents a late transcript from replacing the current page or match", async () => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.ReadingRequest, "function");
	const requests = new api.ReadingRequest();
	const first = requests.begin(2, null);
	assert.ok(first);
	assert.equal(requests.begin(2, null), null);
	const second = requests.begin(3, { start: 2, length: 1 });
	assert.ok(second);
	assert.equal(first.aborted, true);
	assert.equal(requests.begin(3, { start: 2, length: 1 }), null);
	const other = requests.begin(3, { start: 4, length: 1 });
	assert.ok(other);
	assert.equal(second.aborted, true);
	assert.equal(other.aborted, false);
	requests.close();
	assert.ok(other.aborted);
	assert.ok(requests.begin(3, { start: 4, length: 1 }));
});

test("opens a shared passage under its citation without a document request", async (t) => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.openTranscript, "function");
	const paths: string[] = [];
	const id = "b".repeat(64);
	t.mock.method(globalThis, "fetch", async (url: string) => {
		paths.push(url);
		return Response.json({
			pages: ["one", "second\nline"],
			citations: [94, 97],
		});
	});
	const signal = new AbortController().signal;
	const read = await api.openTranscript(id, signal);
	assert.equal(read.total, 2);
	const line = read.page(2, "second\nline");
	assert.equal(line?.match, "second\nline");
	assert.equal(line?.citation, 97);
	assert.equal(read.page(1, "two")?.before, "one");
	assert.equal(read.page(3, ""), null);
	assert.deepEqual(paths, [`./api/books/${id}/text`]);
});

test("avoids requesting restricted pages or uncached scan previews", async () => {
	const api = await import("../src/api.ts");
	assert.equal(typeof api.canPreview, "function");
	const sheets = [
		{ page: 2, part: 2, citation: 5 },
		{ page: 3, part: 2, citation: 6 },
	];
	assert.equal(api.canPreview({ text_only: true }, 1), false);
	assert.equal(api.canPreview({ sheets }, 1), true);
	assert.equal(api.canPreview({ sheets }, 2), false);
	assert.equal(api.canPreview({}, 2), true);
});

test("rejects duplicated citations or progress for a different volume size", async (t) => {
	const id = "a".repeat(64);
	const sheet = { citation: 4, page: 2, part: 8 };
	const book = {
		id,
		title: "Letters",
		folder: "Archive",
		folder_id: "f".repeat(64),
		progress: null,
		duplicate_title: false,
	};
	let result: unknown = { ...book, sheets: [sheet, { ...sheet, page: 3 }] };
	t.mock.method(globalThis, "fetch", async () =>
		Response.json({ status: "ready", book: result }),
	);
	const read = () => getBook(id, new AbortController().signal);
	await assert.rejects(read());
	result = { ...book, sheets: [sheet], progress: { page: 2, total: 2 } };
	await assert.rejects(read());
	result = { ...book, sheets: [sheet] };
	assert.deepEqual(await read(), { status: "ready", book: result });
});

test("keeps shared views free of a private reading position", async (t) => {
	const id = "4".repeat(64);
	const book = {
		id,
		title: "Letters",
		folder: "A",
		folder_id: "",
		progress: { page: 1, total: 2 },
		duplicate_title: false,
		text_only: true,
	};
	t.mock.method(globalThis, "fetch", async () =>
		Response.json({ status: "ready", book }),
	);
	await assert.rejects(getBook(id, new AbortController().signal));
});

test("uses the host ranking for empty searches and rejects stale suggestions", async (t) => {
	const signal = new AbortController().signal;
	const scope = { folder: "", query: "not in index" };
	const plain = {
		hits: [],
		page: 1,
		pages: 1,
		total: 0,
		searched: 1,
		books: 1,
		related: false,
	};
	const hint = {
		series: "Examples",
		volumes: { 1: { book: "b".repeat(64), citations: [11, 12] } },
	};
	let current: unknown = { ...plain, suggest: hint };
	t.mock.method(globalThis, "fetch", async () => Response.json(current));
	const hit = {
		book: "b".repeat(64),
		title: "Book",
		page: 2,
		before: "Close",
		match: "",
		after: "",
		folder: "Examples",
	};
	let calls = 0;
	const suggest = async (q: string, options: unknown) => {
		calls++;
		assert.equal(q, scope.query);
		assert.deepEqual(options, hint);
		return [hit];
	};
	const result = await getPassages(1, scope, signal, suggest);
	assert.deepEqual(result.hits, [hit]);
	assert.equal(result.related, true);
	assert.equal(result.total, 1);
	const stale = await getPassages(1, scope, signal, async () => [
		{ ...hit, page: 0 },
	]);
	assert.equal(stale.total, 0);
	current = { ...plain, total: 1, hits: [hit], suggest: hint };
	const exact = await getPassages(1, scope, signal, suggest);
	assert.equal(exact.related, false);
	assert.equal(calls, 1);
});

test("distinguishes matching book titles by collection before a search", async () => {
	const { folderLabel } = await import("../src/api.ts");
	assert.equal(typeof folderLabel, "function");
	const scope = { folder: "", query: "" };
	const book = {
		folder_id: "a".repeat(64),
		folder: "Archive",
		duplicate_title: true,
	};
	assert.equal(folderLabel(book, scope), "Archive");
	assert.equal(
		folderLabel({ ...book, folder: "", folder_id: "" }, scope),
		"Books folder",
	);
	const unique = { ...book, duplicate_title: false };
	assert.equal(folderLabel(unique, scope), null);
	assert.equal(folderLabel(unique, { ...scope, query: "Letters" }), "Archive");
	assert.equal(
		folderLabel(unique, { folder: book.folder_id, query: "Letters" }),
		null,
	);
});

test("anchors revised hits even when edits preserve the total page length", async () => {
	const { sourceMatch } = await import("../src/api.ts");
	const data = {
		pages: ["needley", "abccde", "aYccde", "123456"],
		originals: { "1": "xneedle", "2": "ccabcc", "3": "aXccde", "4": "123" },
	};
	assert.deepEqual(sourceMatch(data, 1, { start: 0, length: 6 }), {
		start: 1,
		length: 6,
	});
	assert.equal(sourceMatch(data, 2, { start: 2, length: 2 }), null);
	assert.deepEqual(sourceMatch(data, 3, { start: 1, length: 1 }), {
		start: 1,
		length: 1,
	});
	assert.equal(sourceMatch(data, 4, { start: 3, length: 1 }), null);
});

test("keeps a search selection with the text that supplied the offsets", async () => {
	const { readPage } = await import("../src/api.ts");
	const signal = new AbortController().signal;
	let fetches = 0;
	const load = async () => {
		fetches++;
		return { pages: ["Xcat"] };
	};
	const pdf = async () => [{ str: "ca", hasEOL: true }, { str: "t" }];
	const match = { start: 0, length: 3, text: null };
	const fromPdf = await readPage(1, load, pdf, signal, match);
	assert.equal(fetches, 0);
	assert.equal(fromPdf.match, "ca\nt");
	const prepared = await readPage(1, load, pdf, signal, {
		...match,
		text: { pages: ["dog"], citations: [22] },
	});
	assert.equal(prepared.match, "dog");
	assert.equal(prepared.citation, 22);
	assert.equal(fetches, 0);
	assert.equal((await readPage(1, load, pdf, signal)).before, "Xcat");
	assert.equal(fetches, 1);
});

test("bounds shared book links to the current visible page count", async (t) => {
	const { openTranscript } = await import("../src/api.ts");
	const signal = new AbortController().signal;
	t.mock.method(globalThis, "fetch", async () =>
		Response.json({ pages: ["A", "B"], citations: [7, 8] }),
	);
	for (const [request, want] of [
		[3, 2],
		[2, 2],
		[1, 1],
		[0, 1],
	] as const) {
		const reading = await openTranscript("a".repeat(64), signal, request);
		assert.equal(reading.first, want);
		assert.equal(reading.page(reading.first, "")?.citation, 6 + want);
	}
});

test("identifies a failed shared text request separately from a missing PDF", async (t) => {
	const api = await import("../src/api.ts");
	t.mock.method(
		globalThis,
		"fetch",
		async () => new Response(null, { status: 503 }),
	);
	await assert.rejects(
		api.openTranscript("a".repeat(64), new AbortController().signal),
		{ name: "TextUnavailable", message: "Text unavailable" },
	);
});
