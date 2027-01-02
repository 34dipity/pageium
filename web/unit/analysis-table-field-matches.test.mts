import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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

test("traces the exact source cells of a marked field in each reading", async () => {
	const data = await read();
	assert.deepEqual(data.reference.skipped, {
		marked: 1,
		missing: 1,
		dash: 1,
		blank: 1,
		long: 1,
	});
	assert.equal(data.reference.eligible, 5);
	assert.equal(data.reference.pages[0].record, "https://host/pages/85");
	assert.equal(
		data.target.pages[0].url,
		`https://host/#book=${book}&folder=&page=1`,
	);
	assert.equal(data.target.pages[0].source, "current");
	assert.equal(data.target.pages[0].reviewed, true);
	assert.deepEqual(data.items[0].target, {
		page: 1,
		line: 1,
		column: 1,
		start: 0,
		end: 5,
		text: " 𠮷□ ",
	});
	assert.equal(data.items[0].match.line, 2);
	assert.equal(data.items[3].match, null);
	const folded = await read({ spaces: "ignore_ascii", take: 2 });
	assert.deepEqual(
		folded.items.map(
			(r: { forms: number; occurrences: number; match: { text: string } }) => [
				r.forms,
				r.occurrences,
				r.match.text,
			],
		),
		[
			[1, 2, "𠮷 星"],
			[1, 2, "𠮷星"],
		],
	);
	assert.equal(folded.next, 2);
	const orig = await read({ source: "original" });
	assert.equal(orig.target.pages[0].source, "original");
	assert.equal(
		orig.reference.pages[0].digest,
		createHash("sha256").update(originals[2]).digest("hex"),
	);
	assert.deepEqual(orig.counts, { single: 0, multiple: 2, unmatched: 0 });
	const found = [];
	for (const { target, match } of orig.items) {
		assert.equal(originals[1].slice(target.start, target.end), target.text);
		assert.equal(originals[2].slice(match.start, match.end), match.text);
		found.push([target.text, match.text]);
	}
	assert.deepEqual(found, [
		["□か\u3099", "🌺が"],
		["□か\u3099", "南が"],
		["山□", "山田"],
		["山□", "山田"],
	]);
});
