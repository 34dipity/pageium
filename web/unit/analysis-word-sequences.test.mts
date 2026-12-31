import assert from "node:assert/strict";
import { test } from "node:test";

test("ranks phrases by occurrence and page coverage with a reusable citation", async () => {
	const api = await import("../src/analysis/word-sequences.mts").catch(
		() => null,
	);
	assert(api);
	const page = (book: string, page: number, text: string) => ({
		book,
		url: "u",
		page,
		text,
	});
	const pages = [
		page("a", 1, "犬と犬と犬。猫が走る。"),
		page("a", 2, "猫が走った。"),
		page("b", 1, "猫が走る。"),
	];
	const opt = {
		field: "lemma",
		query: "走る",
		width: 2,
		min: 1,
		skip: 0,
		take: 1,
	} as const;
	const a = api.wordSequences(pages, opt);
	assert.equal(a.total, 2);
	assert.equal(a.next, 1);
	assert.equal(a.matches, 4);
	const first = a.sequences[0];
	assert(first);
	assert.deepEqual(first.terms, ["が", "走る"]);
	assert.deepEqual([first.count, first.pages, first.books], [3, 3, 2]);
	assert.equal(first.sample.book, "a");
	assert.equal(first.sample.start, 7);
	assert.equal(first.sample.end, 10);
	assert.equal(api.wordSequences(pages, { ...opt, min: 2 }).total, 1);
	assert.equal(api.wordSequences(pages, { ...opt, skip: 1 }).next, null);
	const b = api.wordSequences(pages, { ...opt, query: "犬", width: 3 });
	assert.equal(b.sequences[0]?.count, 2);
	assert.equal(b.sequences[0]?.pages, 1);
	assert.equal(b.matches, 3);
});
