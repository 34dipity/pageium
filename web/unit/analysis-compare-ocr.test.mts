import assert from "node:assert/strict";
import { test } from "node:test";

test("cites the selected page and shows original excerpts from each reading", async () => {
	const api = await import("../src/analysis/compare-ocr.mts").catch(() => null);
	assert(api);
	const t = api.compareOcr;
	const book = "a".repeat(64),
		signal = new AbortController().signal;
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, folder: "", title: "t" }],
		text: async () => ({ pages: ["春夏秋冬口昼夜朝夕"], citations: [54] }),
	};
	const readings = ["ink", "paper"].map((engine) => ({
		engine,
		text: "春夏秋冬ロ昼夜朝夕",
	}));
	const result = await t.run({ book, page: 1, readings }, source, signal);
	assert.equal(result.total, 1);
	assert.equal(result.source, "current");
	assert.equal(result.record, "https://host/pages/54");
	assert.equal(result.digest.length, 64);
	assert(!("text" in result));
	assert.deepEqual(result.items, [
		{
			start: 4,
			end: 5,
			before: "春夏秋冬",
			match: "口",
			after: "昼夜朝夕",
			support: readings.map(({ engine }) => ({
				engine,
				start: 4,
				end: 5,
				text: "ロ",
			})),
		},
	]);
});

test("keeps width and radical differences unless compatibility comparison is requested", async () => {
	const { compareOcr } = await import("../src/analysis/compare-ocr.mts");
	const book = "b".repeat(64),
		signal = new AbortController().signal;
	let content = "１２３４口⾃⼰紹介";
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, folder: "", title: "t" }],
		text: async () => ({ pages: [content] }),
	};
	const compare = (reading: string, extra: object = {}) =>
		compareOcr.run(
			{
				book,
				page: 1,
				readings: ["a", "b"].map((engine) => ({ engine, text: reading })),
				...extra,
			},
			source,
			signal,
		);
	const sample = "1234ロ自己紹介";
	const strict = await compare(sample);
	assert.equal(strict.normalization, "NFC");
	assert.equal(strict.total, 0);
	const folded = { normalization: "NFKC" };
	const found = await compare(sample, folded);
	assert.equal(found.normalization, "NFKC");
	assert.equal(found.total, 1);
	assert.equal(found.items[0]?.before, "１２３４");
	assert.equal(found.items[0]?.after, "⾃⼰紹介");
	assert.equal(found.items[0]?.match, "口");
	assert.equal(found.items[0]?.support[0]?.text, "ロ");
	assert.equal(found.digest, strict.digest);
	content = "春夏秋冬⾃己紹介②本文末尾";
	assert.equal((await compare("春夏秋冬自己紹介2本文末尾")).total, 1);
	assert.equal((await compare("春夏秋冬自己紹介2本文末尾", folded)).total, 0);
	content = "春夏秋冬㍿本文末尾";
	assert.equal((await compare("春夏秋冬株式会社本文末尾", folded)).total, 1);
	await assert.rejects(compare(sample, { normalization: "NFD" }));
});
