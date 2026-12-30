import assert from "node:assert/strict";
import { test } from "node:test";

test("reports dictionary coverage and bounds the text sent to the analyzer", async () => {
	const api = await import("../src/analysis/lexicon.mts").catch(() => null);
	assert(api);
	const { scan, display } = api;
	const text = "a".repeat(201);
	const page = { book: "book", text, url: "url", page: 1 };
	const report = scan(
		[page, { ...page, page: 2, text: "海。" }],
		(p, words) => {
			const [word] = words;
			assert(word);
			if (p.page === 1) {
				const shown = display(word);
				assert.equal(shown.surface, null);
				assert.equal(shown.end, 201);
			} else assert.equal(word.lemma, "海");
		},
	);
	assert.deepEqual(
		[report.tokens, report.unknown, report.oversized],
		[3, 1, 1],
	);
	assert.throws(() => scan([{ ...page, text: "あ".repeat(22000) }], () => {}));
});

test("reports the installed analyzer version for reproducible counts", async () => {
	const { scan } = await import("../src/analysis/lexicon.mts");
	const { createRequire } = await import("node:module");
	const installed = createRequire(import.meta.url)(
		"lindera-wasm-ipadic-nodejs/package.json",
	);
	const report = scan([], () => {});
	assert.equal(Reflect.get(report, "version"), installed.version);
	assert.equal(report.tokens, 0);
});
