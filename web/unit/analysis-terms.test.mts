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

test("ranks terms by frequency or concentration with separate corpus denominators", async () => {
	const api = await import("../src/analysis/vocabulary.mts").catch(() => null);
	assert(api);
	const a = [{ book: "a", page: 1, url: "a", text: "red red blue blue gold" }];
	const b = [
		{
			book: "b",
			page: 1,
			url: "b",
			text: "blue blue red green green green green green green green",
		},
	];
	const vocab = api.vocabulary(a, 1, 2, 0, 1);
	assert.equal(vocab.tokens, 5);
	assert.equal(vocab.distinct, 3);
	assert.equal(vocab.terms[0]?.term, "blue");
	assert.equal(vocab.next, 1);
	const diff = api.compare(a, b, 1, 2, 0, 3);
	assert.equal(diff.referenceTokens, 10);
	assert.equal(diff.terms[0]?.term, "red");
	assert.equal(diff.terms[0]?.reference, 1);
	assert.equal(diff.terms[0]?.perMillion, 400000);
	assert.equal(diff.terms[0]?.referencePerMillion, 100000);
	assert.equal(diff.terms[0]?.sample.url, "a");
	assert.throws(() => api.compare(a, [], 1, 1, 0, 1));
});

test("counts each page once when measuring cooccurrence and excludes missing text", async () => {
	const api = await import("../src/analysis/association.mts").catch(() => null);
	assert(api);
	const pages = [
		"coal coal mine island",
		"coal island island",
		"mine",
		"mine",
		"",
	].map((text, i) => ({ text, url: String(i), page: i + 1, book: "a" }));
	const report = api.associations(pages, "coal", "normalized", 1, 1, 0, 10);
	assert.equal(report.pages, 4);
	assert.equal(report.matches, 2);
	assert.equal(report.terms.length, 2);
	assert.equal(report.terms[0]?.term, "island");
	assert.equal(report.terms[0]?.together, 2);
	assert.equal(report.terms[0]?.lift, 2);
	assert.equal(report.terms[1]?.pages, 3);
	assert.equal(report.terms[1]?.sample.url, "0");
	assert.equal(
		api.associations(pages, "sand", "normalized", 1, 1, 0, 1).total,
		0,
	);
});

test("uses a single code unit per simple character and keeps complex groups intact", async (t) => {
	const { tokens } = await import("../src/analysis/terms.mts");
	const { clusters } = await import("../src/analysis/pages.mts");
	const call = t.mock.method(clusters, "segment");
	const simple = "ＡＢＣ、は\u3099なな 山川。日本 語\n海";
	assert.deepEqual(
		[...tokens(simple, 2)],
		["ab", "bc", "ばな", "なな", "山川", "日本"],
	);
	assert.equal(call.mock.callCount(), 0);
	for (const str of [
		"𠮷野山",
		"文葛\u{E0100}城",
		"a\u0338bcd",
		"山👨\u200d👩\u200d👧川村",
		"\u1100\u1101ab",
	]) {
		const units = Array.from(
			new Intl.Segmenter("ja", { granularity: "grapheme" }).segment(
				str.normalize("NFKC"),
			),
			(v) => v.segment,
		);
		const pairs = units
			.slice(1)
			.map((v, i) => [units[i] ?? "", v])
			.filter((parts) => parts.every((p) => /[\p{L}\p{N}]/u.test(p)))
			.map((parts) => parts.join(""));
		assert.deepEqual([...tokens(str, 2)], pairs);
	}
});
