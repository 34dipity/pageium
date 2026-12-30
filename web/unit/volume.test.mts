import assert from "node:assert/strict";
import { test } from "node:test";
import * as catalog from "../src/api.ts";

test("loads volume parts on demand and releases them when the book closes", async () => {
	assert.equal(typeof catalog.Volume, "function");
	const requests: number[] = [];
	const closed: number[] = [];
	const volume = new catalog.Volume(
		[
			{ part: 1, page: 9, citation: 1 },
			{ part: 2, page: 4, citation: 2 },
			{ part: 1, page: 10, citation: 3 },
		],
		(part: number) => {
			requests.push(part);
			return {
				promise: Promise.resolve({
					getPage: async (page: number) => [part, page],
				}),
				destroy: async () => {
					closed.push(part);
				},
			};
		},
	);
	assert.equal(volume.numPages, 3);
	await assert.rejects(volume.getPage(4));
	assert.deepEqual(requests, []);
	assert.deepEqual(await Promise.all([volume.getPage(1), volume.getPage(3)]), [
		[1, 9],
		[1, 10],
	]);
	assert.deepEqual(requests, [1]);
	assert.deepEqual(await volume.getPage(2), [2, 4]);
	await volume.destroy();
	await volume.destroy();
	await assert.rejects(volume.getPage(1));
	assert.deepEqual(requests, [1, 2]);
	assert.deepEqual(closed, [1, 2]);
});

test("groups consecutive sheets by source for the contents panel", () => {
	const volume = new catalog.Volume(
		[
			{ part: 2, page: 5, citation: 6 },
			{ part: 2, page: 6, citation: 7 },
			{ part: 1, page: 1, citation: 1 },
			{ part: 2, page: 7, citation: 8 },
		],
		() => {
			throw new Error("Contents must not open files");
		},
	);
	assert.deepEqual(Reflect.get(volume, "sections"), [
		{ first: 1, last: 2 },
		{ first: 3, last: 3 },
		{ first: 4, last: 4 },
	]);
});

test("maps viewer page counts and part URLs to the whole volume", () => {
	const sheets = [
		{ part: 2, page: 17, citation: 25 },
		{ part: 3, page: 1, citation: 26 },
	];
	const volume = new catalog.Volume(sheets, () => {
		throw new Error("Not opened");
	});
	assert.equal(volume.pagesMapper?.pagesNumber, 2);
	assert.equal(
		catalog.pdfUrl("book", sheets[1]?.part),
		"./api/books/book/parts/3",
	);
	assert.equal(catalog.pdfUrl("book"), "./api/books/book/pdf");
	assert.throws(() => catalog.pdfUrl("book", 0));
});
