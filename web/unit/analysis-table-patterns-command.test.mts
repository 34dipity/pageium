import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("rejects conflicting field selections before opening a book", async () => {
	const name = "table_patterns";
	const book = "a".repeat(64);
	const args = { book, from: 1, through: 64, width: 2, columns: [2, 1] };
	let reads = 0;
	const data = {
		base: "x/",
		books: async () => {
			reads++;
			return [];
		},
		text: async () => ({ pages: [] }),
	};
	for (const bad of [
		{ columns: [1, 1] },
		{ columns: [3] },
		{ width: 1 },
		{ through: 65 },
		{ from: 65 },
		{ values: ["x"] },
		{ values: ["", "　"] },
		{ view: "groups", values: ["", ""] },
		{ values: ["", "\n"] },
	]) {
		const r = await execute(
			name,
			{ ...args, ...bad },
			data,
			new AbortController().signal,
		);
		assert.deepEqual(r, { ok: false, text: "Check the tool arguments." });
	}
	assert.equal(reads, 0);
});
