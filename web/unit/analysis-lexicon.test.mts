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

test("reuses unchanged readings while keeping the current citations and direct fallback", async (context) => {
	const { scan } = await import("../src/analysis/lexicon.mts");
	const { prepareWords } = await import("../src/analysis/prepare-words.mts");
	const { saveWords } = await import("../src/analysis/save-words.mts");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { join } = await import("node:path");
	const { tmpdir } = await import("node:os");
	const { TokenizerBuilder } = await import("lindera-wasm-ipadic-nodejs");
	const dir = mkdtempSync(join(tmpdir(), "pageium-scan-")),
		path = join(dir, "words.sqlite3");
	const prev = process.env.PAGEIUM_ANALYSIS_WORDS;
	try {
		const gone = {
				book: "retired",
				page: 1,
				url: "old",
				text: "海を渡った🤝。",
			},
			fresh = { ...gone, book: "visible", page: 2, url: "public" },
			changed = { ...fresh, page: 3, text: " 海を渡った🤝。" };
		const read = (pages: (typeof fresh)[]) => {
			const items: unknown[] = [];
			const analysis = scan(pages, (p, words) => items.push([p, words]));
			return { analysis, items };
		};
		delete process.env.PAGEIUM_ANALYSIS_WORDS;
		const direct = read([fresh, changed]);
		saveWords(path, prepareWords([gone]));
		process.env.PAGEIUM_ANALYSIS_WORDS = path;
		const calls = context.mock.method(TokenizerBuilder.prototype, "build");
		const one = read([fresh]);
		assert.equal(Reflect.get(one.analysis, "reused"), 1);
		assert.equal(calls.mock.callCount(), 0);
		assert.deepEqual(one.items, [direct.items[0]]);
		const mixed = read([fresh, changed]);
		assert.deepEqual(mixed.items, direct.items);
		assert.deepEqual(mixed.analysis, {
			...direct.analysis,
			reused: 1,
			analyzed: 1,
		});
		assert.equal(calls.mock.callCount(), 1);
		assert.throws(() => read([{ ...fresh, text: "あ".repeat(22000) }]));
		process.env.PAGEIUM_ANALYSIS_WORDS = join(dir, "missing");
		assert.deepEqual(read([fresh, changed]), direct);
	} finally {
		if (prev === undefined) delete process.env.PAGEIUM_ANALYSIS_WORDS;
		else process.env.PAGEIUM_ANALYSIS_WORDS = prev;
		rmSync(dir, { recursive: true, force: true });
	}
});
