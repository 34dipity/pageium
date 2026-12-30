import assert from "node:assert/strict";
import { test } from "node:test";

test("groups conjugations by part of speech and keeps unknown spellings separate", async () => {
	const api = await import("../src/analysis/word-forms.mts").catch(() => null);
	assert(api);
	const { wordForms } = api;
	const pages = [
		"海を渡った。海を渡ろう。",
		"海を渡れば。ABC",
		"海を渡る。ABC ABC",
	].map((text, i) => ({
		text,
		book: i === 0 ? "a" : "b",
		url: "u",
		page: i + 1,
	}));
	const result = wordForms(pages, { part: "動詞" }, 1, 0, 1);
	const item = result.terms[0];
	assert(item);
	assert.deepEqual(
		[item.term, item.part, item.count, item.books, item.pages],
		["渡る", "動詞", 4, 2, 3],
	);
	assert.equal(item.sample.surface, "渡っ");
	assert.equal(item.sample.start, 2);
	assert.equal(item.perMillion, 1000000);
	const unknown = wordForms(pages, { status: "unknown" }, 2, 0, 5);
	assert.equal(unknown.terms[0]?.term, "ABC");
	assert.equal(unknown.terms[0]?.count, 3);
	assert.equal(unknown.terms[0]?.unknown, true);
});
