import assert from "node:assert/strict";
import { test } from "node:test";

test("cites the page and its longest uncovered passages in both readings", async () => {
	const api = await import("../src/analysis/ocr-gaps.mts").catch(() => null);
	assert(api);
	const book = "f".repeat(64),
		signal = AbortSignal.timeout(10000);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "", folder: "" }],
		text: async () => ({ pages: ["📖 ⾃己紹介末尾"], citations: [91] }),
	};
	const found = await api.ocrGaps.run(
		{
			book,
			page: 1,
			normalization: "NFKC",
			reading: { engine: "ink", text: "自己紹介文" },
			take: 2,
		},
		source,
		signal,
	);

	assert.equal(found.digest.length, 64);
	assert.equal(found.record, "https://host/pages/91");
	assert.equal(found.total, 3);
	assert.equal(found.next, 2);
	assert.deepEqual(
		found.items.map((r) => [r.side, r.position, r.units, r.match]),
		[
			["page", "end", 2, "末尾"],
			["page", "start", 1, "📖"],
		],
	);
	assert.equal(found.analysis.reading.unmatched, 1);
});
