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
