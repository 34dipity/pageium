import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const a = "a".repeat(64),
	b = "b".repeat(64);
const raw = "海辺0温泉",
	repeated = `${raw}。${raw}`;
const source = {
	base: "https://host/",
	books: async () => [a, b].map((id) => ({ id, folder: "", title: id })),
	text: async () => ({
		pages: ["海辺の温泉", "海辺と温泉", repeated, raw],
		originals: { 1: raw, 2: raw },
	}),
};
async function run(args: object) {
	const r = await execute(
		"revision_candidates",
		{ minPages: 1, view: "groups", ...args },
		source,
		new AbortController().signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}
test("group repeated suggestions by phrase and output before paging", async () => {
	const result = await run({ take: 1 });
	assert.deepEqual(
		[result.total, result.pages, result.groups, result.next],
		[12, 4, 2, 1],
	);
	const [row] = result.items;
	assert.deepEqual(row.group, {
		left: "海辺",
		input: "0",
		right: "温泉",
		output: "と",
	});
	assert.deepEqual([row.matches, row.pages, row.sameEdit], [6, 4, null]);
	assert.deepEqual(
		[row.first.target.page, row.first.sample.page, row.first.competing],
		[3, 2, 1],
	);
	const last = await run({ skip: result.next, take: 1 });
	assert.equal(last.items[0].group.output, "の");
	assert.equal(last.next, null);
});

test("read the exact group within a book and keep evidence for competing readings", async () => {
	const evidence = "same_book";
	const summary = await run({ evidence });
	assert.deepEqual([summary.groups, summary.total], [4, 12]);
	const group = {
		output: "の",
		input: "0",
		right: "温泉",
		left: "海辺",
		book: b,
	};
	assert.deepEqual(summary.items[3].group, group);
	const r = await run({ view: "matches", evidence, group, skip: 1, take: 1 });
	assert.deepEqual([r.total, r.pages, r.next], [3, 2, 2]);
	const [row] = r.items;
	assert.deepEqual(
		[
			row.target.book,
			row.target.page,
			row.target.start,
			row.output,
			row.competing,
		],
		[b, 3, 8, "の", 1],
	);
	assert.equal(row.sample.book, b);
});

test("partition an original replay without mixing target and support counts", async () => {
	for (const evidence of ["same_book", "selection"]) {
		const base = { evidence, target: "original", take: 20 };
		const matches = await run({ ...base, view: "matches" });
		const summary = await run({ ...base, take: 1 });
		assert.deepEqual(
			[matches.total, matches.pages, matches.sameEdit],
			evidence === "same_book" ? [4, 4, 0] : [8, 4, 4],
		);
		const all = [];
		for (let skip = 0; skip < summary.groups; skip++) {
			const page = await run({ ...base, skip, take: 1 });
			assert.equal(page.next, skip + 1 < summary.groups ? skip + 1 : null);
			const [entry] = page.items;
			const { group } = entry;
			type Hit = {
				left: string;
				right: string;
				output: string;
				sameEdit: boolean;
				target: { match: string; book: string; url: string };
			};
			const expected = matches.items.filter(
				(item: Hit) =>
					item.left === group.left &&
					item.right === group.right &&
					group.input === item.target.match &&
					item.output === group.output &&
					(!group.book || group.book === item.target.book),
			);
			assert.deepEqual(entry.first, expected[0]);
			assert.equal(entry.matches, expected.length);
			assert.equal(
				entry.sameEdit,
				expected.filter((i: Hit) => i.sameEdit).length,
			);
			assert.equal(
				entry.pages,
				new Set(expected.map((i: Hit) => i.target.url)).size,
			);
			const detail = await run({ ...base, view: "matches", group });
			assert.deepEqual(detail.items, expected);
			assert.equal(entry.sameEdit, detail.sameEdit);
			for (const item of detail.items) {
				assert.notEqual(item.sample.url, item.target.url);
				all.push(item);
			}
		}
		assert.equal(all.length, matches.total);
		assert.equal(all.filter((i) => i.sameEdit).length, summary.sameEdit);
	}
});
