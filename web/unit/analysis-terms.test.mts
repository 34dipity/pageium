import assert from "node:assert/strict";
import { test } from "node:test";

test("counts words and overlapping character groups with book and page coverage", async () => {
	const api = await import("../src/analysis/terms.mts").catch(() => null);
	assert(api);
	const pages = [
		{ book: "a", page: 1, text: "ＡＢＣ abc 本本本、川", url: "one" },
		{ book: "a", page: 2, text: "Abc", url: "two" },
		{ book: "b", page: 1, text: "abc", url: "three" },
	];
	const words = api.frequencies(pages, 1);
	const abc = words.terms.get("abc");
	assert.equal(abc?.count, 4);
	assert.equal(abc?.pages, 3);
	assert.equal(abc?.books, 2);
	assert.equal(abc?.sample.url, "one");
	const pairs = api.frequencies(pages, 2);
	assert.equal(pairs.terms.get("本本")?.count, 2);
	assert(!pairs.terms.has("本川"));
	assert(!pairs.terms.has("ca"));
	assert.equal(
		api.frequencies(
			[{ book: "z", page: 1, url: "url", text: "𠮷は\u3099𠮷" }],
			2,
		).tokens,
		2,
	);
});
