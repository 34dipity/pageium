import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("pages through cited fields in an imported table", async () => {
	const book = "2".repeat(64);
	const text = `表\r中部　２　　四\n${"注".repeat(41)}`;
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "book", folder: "" }],
		text: async () => ({
			pages: ["変更"],
			citations: [25],
			originals: { 1: text },
		}),
	};
	const run = async (o: object) => {
		const r = await execute(
			"table_rows",
			{ book, page: 1, source: "original", ...o },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	};
	const a = await run({ firstLine: 2, width: 2, take: 1 });
	assert.equal(a.record, "https://host/pages/25");
	assert.equal(a.digest, createHash("sha256").update(text).digest("hex"));
	assert.equal(a.next, 3);
	const [r] = a.rows;
	assert.deepEqual(
		[r.start, r.end, r.line, r.count, r.nextColumn],
		[2, 9, 2, 4, 3],
	);
	assert.equal(r.cells[1].value, "2");
	const b = await run({ firstLine: 2, firstColumn: r.nextColumn });
	assert.equal(b.rows[0].cells[0].kind, "blank");
	assert.equal(b.rows[0].cells[1].value, "4");
	assert.equal(b.rows[0].nextColumn, null);
	const last = await run({ firstLine: a.next });
	assert.equal(last.next, null);
	assert.equal(last.rows[0].cells[0].kind, "long");
	assert.equal(last.rows[0].cells[0].text, null);
});
