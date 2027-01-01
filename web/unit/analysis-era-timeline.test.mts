import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

const book = "f".repeat(64);
const source = {
	base: "https://host/",
	books: async () => [{ id: book, folder: "", title: "Book" }],
	text: async () => ({
		pages: [
			"年度　項目\r\n昭和八・五　橋を架ける\n",
			"五　学校を移す\n６　学校を開く\n3　学校を閉じる\n四　広場\n昭和九　港\n十　海岸",
			"22　船\n12　交番\n昭和十・二　公園",
		],
		originals: {
			1: "昭和七・五月　工事",
			2: "昭和七・五　学校の工事\n6　学校へ",
		},
		citations: [90, 91, 92],
	}),
};
async function run(args: object = {}) {
	const r = await execute(
		"era_timeline",
		{ book, from: 1, through: 3, ...args },
		source,
		new AbortController().signal,
	);
	assert(r.ok, r.text);
	return JSON.parse(r.text);
}

test("read printed months in the selected range of a single book", async () => {
	const r = await run({ through: 1 });
	assert.equal(r.coverage.selected, 1);
	assert.equal(r.total, 1);
	const [row] = r.items;
	assert.deepEqual(
		[row.page, row.line, row.label, row.era, row.year, row.month],
		[1, 2, "昭和八・五", "昭和", 8, 5],
	);
	assert.equal(row.match, "昭和八・五　橋を架ける");
});
