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
