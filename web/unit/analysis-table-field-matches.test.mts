import assert from "node:assert/strict";
import test from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

const name = "table_field_matches";
const book = "d".repeat(64);
const pages = [
	" 𠮷□ |x\n他|が星\n同□|y\n□島|z",
	`1|𠮷 星\n2|𠮷星\n3|同市\n4|同郡\n5|北□\n6|☆\n7\n8|－\n9|  \n10|${"a".repeat(41)}`,
];
const originals = {
	1: "□か\u3099|x\n余|y\n山□|z\n表示|z",
	2: "a|🌺が\nb|北星\nc|山田\nd|南が\ne|星\nf|山田\ng\nh\ni\nj",
};
const src = {
	base: "https://host/",
	books: async () => [{ id: book, title: "Sky", folder: "" }],
	text: async () => ({ pages, originals, citations: [23, 85] }),
};
const params = {
	book,
	separator: "pipe",
	target: { column: 1, ranges: [{ page: 1, first: 1, last: 4 }] },
	reference: { column: 2, ranges: [{ page: 2, first: 1, last: 10 }] },
};
async function read(extra: object = {}) {
	const r = await execute(
		name,
		{ ...params, ...extra },
		src,
		new AbortController().signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}

test("finds complete entries for marked gaps in a single book", async () => {
	const tool = definitions.find((t) => t.name === name);
	assert(tool?.annotations.readOnlyHint);
	assert.deepEqual(tool.inputSchema.required, ["book", "target", "reference"]);
	const data = await read();
	assert.equal(data.spaces, "keep");
	assert.equal(data.evidence, "other_pages");
	assert.deepEqual(data.counts, { single: 1, multiple: 1, unmatched: 1 });
	assert.equal(data.total, 4);
	assert.deepEqual(data.target.skipped, { complete: 1 });
});
