import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("text run views validate requests and paginate matching pages", async () => {
	const id = "b".repeat(64);
	let reads = 0;
	const shelf = {
		base: "https://host/",
		books: async () => {
			reads++;
			return [{ id, title: "Book", folder: "" }];
		},
		text: async () => ({
			pages: ["", "か\u3099か\u3099か\u3099\r\n𠮷", "・・・・", "00000000"],
			originals: { 1: "000x111   ", 4: "" },
			citations: [4, 3, 2, 1],
		}),
	};
	const query = (fields: object) =>
		execute(
			"text_runs",
			{ kind: "repeated", source: "original", min: 3, ...fields },
			shelf,
			new AbortController().signal,
		);
	for (const fields of [
		{ view: "book" },
		{ view: null },
		{ order: "density" },
		{ view: "runs", order: "runs" },
		{ view: "pages", order: "books" },
		{ view: "pages", order: 5 },
	])
		assert(!(await query(fields)).ok);
	assert.equal(reads, 0);
	const read = async (fields: object) => {
		const r = await query(fields);
		assert(r.ok);
		return JSON.parse(r.text);
	};
	const plain = await read({});
	assert.deepEqual(await read({ view: "runs" }), plain);
	assert(!("view" in plain));
	assert.equal(plain.items.length, 4);
	const page = await read({ view: "pages", skip: 2, take: 1 });
	assert.equal(page.order, "density");
	assert.equal(page.view, "pages");
	assert.equal(page.total, plain.total);
	assert.deepEqual(page.longest, plain.longest);
	assert.equal(page.next, null);
	assert.equal(page.items[0].pageCharacters, 5);
	assert.equal(page.items[0].density, 0.6);
	assert.equal(page.items[0].longest.record, "https://host/pages/3");
	for (const [order, pages] of [
		["density", [3, 1, 2]],
		["characters", [1, 3, 2]],
		["runs", [1, 2, 3]],
	] as const) {
		const results = await read({ view: "pages", order });
		assert.deepEqual(
			results.items.map((v: { longest: { page: number } }) => v.longest.page),
			pages,
		);
	}
	const limited = await read({
		view: "pages",
		from: 2,
		characters: "・",
		through: 4,
	});
	assert.equal(limited.pages, 1);
	assert.equal(limited.coverage.selected, 3);
});
