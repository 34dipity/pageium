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
