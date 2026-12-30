import assert from "node:assert/strict";
import { test } from "node:test";

test("finds inflections by lemma and distinguishes unknown forms from readings", async () => {
	const api = await import("../src/analysis/find-word.mts").catch(() => null);
	assert(api);
	const { locateWords } = api;
	const pages = ["海を渡った。海を渡ろう。", "海へ渡れば。ABC"].map(
		(text, i) => ({ text, book: "a", url: "u", page: i + 1 }),
	);
	const t = { query: "渡る", field: "lemma" as const, part: "動詞" };
	const result = locateWords(pages, t, 1, 1);
	assert.deepEqual([result.total, result.pages, result.next], [3, 2, 2]);
	assert.equal(result.hits[0]?.context.match, "渡ろ");
	assert.equal(result.hits[0]?.word.form, "未然ウ接続");
	assert.equal(locateWords(pages, { ...t, part: "名詞" }, 0, 8).total, 0);
	assert.equal(
		locateWords(pages, { field: "reading", query: "うみ" }, 0, 8).total,
		3,
	);
	const raw = { field: "surface" as const, query: "ＡＢＣ" };
	assert.equal(locateWords(pages, raw, 0, 1).hits[0]?.word.unknown, true);
	assert.equal(locateWords(pages, { ...raw, field: "lemma" }, 0, 1).total, 0);
});

test("summarizes every observed spelling even beyond the current search window", async () => {
	const { locateWords } = await import("../src/analysis/find-word.mts");
	const pages = [
		"海を渡った。海を渡った。",
		"海を渡れば。",
		"海を渡った。",
	].map((text, i) => ({
		text,
		book: i < 2 ? "a" : "b",
		page: i + 1,
		url: "u",
	}));
	const result = locateWords(pages, { field: "lemma", query: "渡る" }, 1, 1);
	assert.equal(result.hits.length, 1);
	assert.equal(result.books, 2);
	assert.equal(result.distinct, 2);
	assert.equal(result.surfaces[0]?.surface, "渡っ");
	assert.equal(result.surfaces[0]?.count, 3);
	assert.equal(result.surfaces[1]?.sample.page, 2);
	assert.equal(result.surfaces[1]?.sample.start, 2);
});

test("normalizes distinct search keys by dictionary field before scanning", async () => {
	const api = await import("../src/analysis/find-word.mts");
	assert("wordKey" in api);
	const { wordKey } = api;
	assert.equal(wordKey("ﾜﾀﾙ", "reading"), wordKey("わたる", "reading"));
	assert.notEqual(wordKey("ﾜﾀﾙ", "surface"), wordKey("わたる", "surface"));
	assert.equal(wordKey("Ａ", "lemma"), "a");
});
