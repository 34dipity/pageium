import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("cites three passages and compares whole edits on imported pages", async () => {
	const book = "a".repeat(64);
	const pages = "海に出 山に登 花に水。花に水。 花に水 花に水 花の水".split(
		" ",
	);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "A", folder: "" }],
		text: async () => ({
			pages,
			originals: {
				1: "海11出",
				2: "山11登",
				3: "花11水。花11水。",
				6: "花11水",
			},
		}),
	};
	async function run(args: object) {
		const r = await execute(
			"substitution_candidates",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const args = { target: "original", take: 2 };
	const result = await run(args);
	assert.deepEqual(
		[result.total, result.pages, result.targets, result.sameEdit, result.next],
		[3, 2, 4, 2, 2],
	);
	const [first, second] = result.items;
	assert.deepEqual(
		[first.target.page, first.sameEdit, first.competing, first.score],
		[6, false, 0, 9],
	);

	assert.equal(second.sameEdit, true);
	assert.equal(second.target.source, "original");
	assert.equal(second.phrase.page, 4);
	assert.equal(second.sample.page, 1);
	const last = await run({ ...args, skip: result.next });
	assert.deepEqual([last.items[0].target.start, last.next], [6, null]);
	assert.equal((await run({ ...args, through: 4 })).total, 0);
	assert.equal((await run({})).sameEdit, null);
});
