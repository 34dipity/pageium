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
