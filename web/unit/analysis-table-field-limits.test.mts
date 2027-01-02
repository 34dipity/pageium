import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("continues through the last repeated occurrence at the selection limits", async () => {
	const book = "f".repeat(64);
	const targetText = `${"𠮷".repeat(19)}a□`,
		complete = `${"𠮷".repeat(19)}ab`;
	const table = (row: string, n: number) =>
		Array<string>(n).fill(row).join("\n");
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "Scan", folder: "" }],
		text: async () => ({
			pages: [table(targetText, 512), table(complete, 1024)],
		}),
	};
	const args = {
		book,
		target: { column: 1, ranges: [{ page: 1, first: 1, last: 512 }] },
		reference: { column: 1, ranges: [{ page: 2, first: 1, last: 1024 }] },
	};
	const run = async (skip: number) => {
		const r = await execute(
			"table_field_matches",
			{ ...args, skip, take: 20 },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		assert(Buffer.byteLength(r.text) < 65536);
		return JSON.parse(r.text);
	};
	const total = 512 * 1024,
		crossing = await run(total - 1025);
	assert.equal(crossing.next, total - 1005);
	assert.equal(crossing.items.length, 20);
	assert.deepEqual(
		[
			crossing.items[0].target.line,
			crossing.items[0].match.line,
			crossing.items[1].target.line,
			crossing.items[1].match.line,
		],
		[511, 1024, 512, 1],
	);
	const last = await run(total - 1);
	assert.deepEqual(last.counts, { single: 0, multiple: 512, unmatched: 0 });
	assert.equal(last.total, total);
	assert.equal(last.items.length, 1);
	assert.equal(last.next, null);
	const r = last.items[0];
	assert.equal(r.occurrences, 1024);
	assert.equal(r.forms, 1);
	assert.equal(r.match.text, complete);
	assert.equal(r.target.text, targetText);
	assert.deepEqual([r.target.line, r.match.line], [512, 1024]);
	const none = await run(total);
	assert.equal(none.next, null);
	assert.deepEqual(none.items, []);
});
