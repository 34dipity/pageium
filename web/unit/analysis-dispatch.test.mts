import assert from "node:assert/strict";
import { test } from "node:test";

test("dispatches named read operations and bounds output without reflecting private errors", async () => {
	const api = await import("../src/analysis/dispatch.mts").catch(() => null);
	assert(api);
	const id = "a".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "春", folder: "t" }],
		text: async () => ({ pages: ["春"] }),
	};
	const s = new AbortController().signal;
	const names = api.definitions.map((t) => t.name);
	assert.equal(new Set(names).size, names.length);
	assert(names.includes("read_page"));
	assert(names.includes("quality"));
	assert(api.definitions.every((t) => t.annotations.readOnlyHint));
	const call = (name: string, args: unknown) =>
		api.execute(name, args, source, s);
	const ok = await call("read_page", { book: id, page: 1 });
	assert(ok.ok);
	assert.equal(JSON.parse(ok.text).text, "春");
	assert.equal((await call("erase", {})).ok, false);
	assert.equal((await call("quality", { file: "secret" })).ok, false);
	source.books = async () => [{ id, title: "春".repeat(30000), folder: "" }];
	const large = await call("list_books", {});
	assert(!large.ok);
	assert(large.text.length < 256);
	source.books = async () => {
		throw new Error("secret");
	};
	const bad = await call("list_books", {});
	assert(!bad.ok);
	assert(!bad.text.includes("secret"));
});

test("tells the caller when the ranking query has no usable terms or too many", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const source = {
		base: "https://host/",
		books: async () => [],
		text: async () => null,
	};
	const signal = new AbortController().signal;
	for (const args of [
		{ query: "a", width: 5 },
		{
			query: Array.from({ length: 42 }, (_, i) =>
				String.fromCodePoint(0x4000 + i),
			).join(""),
			width: 2,
		},
		{ query: "海".repeat(2), width: 6 },
	]) {
		const result = await execute("rank_pages", args, source, signal);
		assert.deepEqual(result, { ok: false, text: "Check the tool arguments." });
	}
});

test("counts query length in code points across schema and phrase checks", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64),
		query = "𠮷".repeat(120);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "title", folder: "" }],
		text: async () => ({ pages: [query] }),
	};
	const call = (query: string) =>
		execute("concordance", { query }, source, new AbortController().signal);
	const result = await call(query);
	assert(result.ok);
	assert.equal(JSON.parse(result.text).hits[0].end, 240);
	for (const s of [`${query}a`, "\u200b", "\ud800"])
		assert.equal((await call(s)).text, "Check the tool arguments.");
});

test("inspects current or imported Japanese text and compares observed context variants", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "a".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, folder: "", title: "t" }],
		text: async () => ({
			pages: ["海を渡った。", "海へ渡る。"],
			originals: { "1": "海を渡る。" },
		}),
	};
	const run = (name: string, args: unknown) =>
		execute(name, args, source, new AbortController().signal);
	const page = { book, page: 1, start: 2, take: 1 };
	const current = await run("morphology", page);
	assert(current.ok);
	assert.equal(JSON.parse(current.text).items[0].surface, "渡っ");
	const orig = await run("morphology", { ...page, source: "original" });
	assert.equal(JSON.parse(orig.text).items[0].surface, "渡る");
	assert(
		!(await run("morphology", { ...page, page: 2, source: "original" })).ok,
	);
	const gaps = await run("context_variants", { left: "海", right: "渡" });
	assert(gaps.ok);
	assert.equal(JSON.parse(gaps.text).total, 2);
});

test("applies book filters and part filters to dictionary searches and counts", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "t", folder: "" }],
		text: async () => ({ pages: ["海を渡った。", "海を渡れば。"] }),
	};
	const read = async (name: string, args: unknown) => {
		const r = await execute(name, args, source, new AbortController().signal);
		assert(r.ok);
		return JSON.parse(r.text);
	};
	const args = { query: "渡る", part: "動詞", through: 1 };
	const hits = await read("lemma_search", args);
	assert.equal(hits.total, 1);
	assert.equal(hits.coverage.selected, 1);
	const forms = await read("word_forms", { part: "動詞", min: 1 });
	assert.equal(forms.terms[0].count, 2);
	const pairs = await read("nearby_terms", { ...args, distance: 2 });
	assert.equal(
		pairs.terms.find((t: { term: string }) => t.term === "海").left,
		1,
	);
});

test("reports the failed read stage without disclosing an address or a title", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64);
	const fail = async () => {
		throw new Error("private");
	};
	const source = {
		base: "https://private/",
		books: async () => [{ id, title: "private", folder: "private" }],
		text: fail,
	};
	const signal = new AbortController().signal;
	const first = await execute(
		"list_books",
		{},
		{ ...source, books: fail },
		signal,
	);
	const second = await execute(
		"concordance",
		{ query: "private" },
		source,
		signal,
	);
	for (const r of [first, second]) {
		assert(!r.ok);
		assert(!r.text.includes("private"));
	}
	assert.match(first.text, /catalog/);
	assert.match(second.text, /book text/);
});

test("separates unavailable books and page sources from invalid excerpt boundaries", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "a".repeat(64);
	const source = {
		base: "https://private/",
		books: async () => [{ id: book, folder: "", title: "private" }],
		text: async () => ({ pages: ["𠮷"] }),
	};
	const call = (args: object) =>
		execute(
			"read_page",
			{ book, page: 1, ...args },
			source,
			new AbortController().signal,
		);
	for (const [args, kind] of [
		[{ book: "b".repeat(64) }, /catalog/],
		[{ page: 2 }, /page/],
		[{ source: "original" }, /imported/],
		[{ start: 1 }, /boundary/],
	] as const) {
		const r = await call(args);
		assert(!r.ok);
		assert.match(r.text, kind);
		assert(!r.text.includes("private"));
	}
});

test("identifies the dictionary page limit without returning page content", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "a".repeat(64);
	const source = {
		base: "https://private/",
		books: async () => [{ id: book, title: "private", folder: "" }],
		text: async () => ({ pages: ["海".repeat(22000)] }),
	};
	for (const name of [
		"morphology",
		"word_forms",
		"lemma_search",
		"nearby_terms",
	]) {
		const args =
			name === "morphology"
				? { book, page: 1 }
				: name === "word_forms"
					? {}
					: { query: "海" };
		const r = await execute(name, args, source, new AbortController().signal);
		assert(!r.ok);
		assert.match(r.text, /64 KiB/);
		assert(!r.text.includes("海"));
	}
});

test("finds a compact quoted passage for several terms with coverage and pagination", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "t", folder: "" }],
		text: async () => ({
			pages: ["空と海を渡った。", "海を渡る。", "海。渡る。"],
			citations: [9, 8, 7],
		}),
	};
	const run = (terms: string[], args = {}) =>
		execute(
			"find_passages",
			{ terms, take: 1, ...args },
			source,
			new AbortController().signal,
		);
	const r = await run(["海", "渡る"]);
	assert(r.ok);
	const first = JSON.parse(r.text);
	assert.deepEqual(
		[
			first.coverage.selected,
			first.total,
			first.hits[0].context.record,
			first.next,
		],
		[3, 2, "https://host/pages/9", 1],
	);
	const next = await run(["海", "渡る"], { skip: first.next });
	assert.equal(JSON.parse(next.text).hits[0].context.page, 2);
	for (const terms of [
		[],
		["海"],
		["a", "a"],
		["a", " "],
		["a", "b", "c", "d", "e", "f", "g"],
	])
		assert(!(await run(terms)).ok);
});

test("keeps semantic index paths outside tool arguments and checks visibility before use", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64);
	const source = {
		base: "https://reader/",
		books: async () => [],
		text: async () => null,
	};
	const run = (args: object) =>
		execute(
			"semantic_search",
			{ query: "海", ...args },
			source,
			new AbortController().signal,
		);
	const tool = definitions.find((t) => t.name === "semantic_search");
	assert(tool?.annotations.readOnlyHint);
	assert(!("index" in tool.inputSchema.properties));
	assert.equal(
		(await run({ index: "secret" })).text,
		"Check the tool arguments.",
	);
	const result = await run({ books: [id] });
	assert(!result.ok);
	assert.match(result.text, /visible catalog/);
	assert(!result.text.includes(id));
});

test("offers nearest neighbors as a separate ranking and keeps the hybrid default", async () => {
	const { definitions, execute } = await import("../src/analysis/dispatch.mts");
	const tool = definitions.find((t) => t.name === "semantic_search");
	assert(tool);
	const field = tool.inputSchema.properties.ranking;
	assert(field);
	assert.equal(field.default, "hybrid");
	assert.deepEqual(field.enum, ["hybrid", "nearest"]);
	const source = {
		base: "https://reader/",
		books: async () => [],
		text: async () => null,
	};
	const run = (ranking: string) =>
		execute(
			"semantic_search",
			{ query: "海", ranking, books: ["a".repeat(64)] },
			source,
			new AbortController().signal,
		);
	assert.match((await run("nearest")).text, /visible catalog/);
	assert.match((await run("other")).text, /tool arguments/);
});

test("limits revision and digit tools to selected visible pages and literal filters", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "c".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "t", folder: "" }],
		text: async () => ({
			pages: ["と１１う", "あにな", "無"],
			originals: { "2": "あ11な", "3": "有" },
			citations: [27, 28, 29],
		}),
	};
	const run = (name: string, args: unknown) =>
		execute(name, args, source, new AbortController().signal);
	const read = async (name: string, extra = {}) => {
		const r = await run(name, { books: [book], through: 2, ...extra });
		assert(r.ok);
		return JSON.parse(r.text);
	};
	const spans = await read("revision_spans");
	assert.equal(spans.total, 1);
	assert.equal(spans.items[0].original.match, "11");
	assert.match(spans.items[0].record, /pages\/28$/);
	const patterns = await read("revision_patterns", { imported: "11" });
	assert.equal(patterns.items[0].sample.current.match, "に");
	const digits = await read("digit_contexts", { digits: "11" });
	assert.equal(digits.items[0].pattern, "と11う");
	assert.equal(digits.coverage.selected, 2);
	for (const v of [11, "", "02a", "12345", "１１", "11\n"]) {
		assert(!(await run("digit_contexts", { digits: v })).ok);
	}
	for (const v of [null, "𠮷".repeat(33), "\udfff"]) {
		assert(!(await run("revision_patterns", { imported: v })).ok);
	}
	assert(!(await run("revision_spans", { books: ["a".repeat(64)] })).ok);
});

test("follows a literal substitution to later occurrences without treating coarse ranges as edits", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "b".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "t", folder: "" }],
		text: async () => ({
			pages: ["あにいーうに", "器", "海", "光".repeat(200)],
			originals: { "1": "あ11い11う11", "2": "器、", "3": "", "4": "" },
		}),
	};
	const read = async (args: object) => {
		const r = await execute(
			"revision_spans",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok);
		return JSON.parse(r.text);
	};
	const arg = { imported: "11", replacement: "に", take: 1 };
	const r = await read(arg);
	assert.deepEqual([r.total, r.pages, r.next, r.coarse], [2, 1, 1, 1]);
	const next = await read({ ...arg, skip: r.next });
	assert.equal(next.items[0].original.start, 7);
	assert.equal((await read({ replacement: "" })).items[0].original.match, "、");
	assert.equal((await read({ imported: "" })).total, 1);
	assert.equal((await read({ imported: "１１" })).total, 0);
});

test("checks current visibility before reusing word spans and observes later corrections", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const { prepareWords } = await import("../src/analysis/prepare-words.mts");
	const { saveWords } = await import("../src/analysis/save-words.mts");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const { DatabaseSync } = await import("node:sqlite");
	const prev = process.env.PAGEIUM_ANALYSIS_WORDS;
	const dir = mkdtempSync(join(tmpdir(), "pageium-visibility-"));
	const path = join(dir, "words.sqlite3");
	const book = "c".repeat(64),
		old = "海を渡った。",
		page = { book, page: 1, url: "private", text: old };
	try {
		saveWords(path, prepareWords([page]));
		process.env.PAGEIUM_ANALYSIS_WORDS = path;
		let text = old,
			visible = true,
			reads = 0,
			catalogs = 0;
		const source = {
			base: "https://books.invalid/",
			books: async () => {
				catalogs++;
				return visible ? [{ id: book, title: "a", folder: "" }] : [];
			},
			text: async () => {
				reads++;
				return { pages: [text], citations: [7] };
			},
		};
		const call = () =>
			execute(
				"lemma_search",
				{ books: [book], query: "渡る" },
				source,
				new AbortController().signal,
			);
		const read = async () => {
			const r = await call();
			assert(r.ok);
			return JSON.parse(r.text);
		};
		const found = await read();
		assert.equal(found.total, 1);
		assert.equal(found.analysis.reused, 1);
		assert.equal(found.hits[0].context.record, "https://books.invalid/pages/7");
		visible = false;
		const denied = await call();
		assert(!denied.ok);
		assert(!denied.text.includes("渡") && !denied.text.includes(book));
		assert.equal(reads, 1);
		visible = true;
		text = "山を登った。";
		const changed = await read();
		assert.equal(changed.total, 0);
		assert.equal(changed.analysis.reused, 0);
		text = old;
		const db = new DatabaseSync(path);
		try {
			db.exec("UPDATE words SET digest=hex(zeroblob(32))");
		} finally {
			db.close();
		}
		const again = await read();
		assert.equal(again.analysis.analyzed, 1);
		assert.equal(again.analysis.reused, 0);
		assert.deepEqual(again.hits, found.hits);
		assert.equal(catalogs, 4);
		assert.equal(reads, 3);
	} finally {
		if (prev === undefined) delete process.env.PAGEIUM_ANALYSIS_WORDS;
		else process.env.PAGEIUM_ANALYSIS_WORDS = prev;
		rmSync(dir, { recursive: true, force: true });
	}
});

test("offers three read-only name searches with scope and original citations", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const book = "a".repeat(64);
	let visible = true,
		reads = 0;
	const source = {
		base: "https://host/",
		books: async () => (visible ? [{ id: book, title: "t", folder: "" }] : []),
		text: async () => {
			reads++;
			return {
				pages: ["東京に山田太郎。", "東京に山田太郎。"],
				citations: [9, 8],
			};
		},
	};
	const run = (name: string, args: object) =>
		execute(
			name,
			{ books: [book], through: 1, mode: "joined", ...args },
			source,
			new AbortController().signal,
		);
	const query = "山田太郎";
	for (const [name, args] of [
		["name_candidates", { role: "full" }],
		["name_mentions", { query }],
		["name_pairs", { anchor: query, anchorRole: "full", kind: "place" }],
	] as const) {
		assert(definitions.find((t) => t.name === name)?.annotations.readOnlyHint);
		assert.match(
			(await run(name, { ...args, kind: "title" })).text,
			/arguments/,
		);
		assert.match(
			(await run(name, { ...args, mode: "auto" })).text,
			/arguments/,
		);
		assert.equal(reads, 0);
		const r = await run(name, args);
		assert(r.ok);
		const p = JSON.parse(r.text);
		assert.equal(p.total, 1);
		assert.equal(p.coverage.selected, 1);
		const row = p.items[0];
		assert.equal((row.sample ?? row).record, "https://host/pages/9");
		assert.equal((row.anchor ?? row.sample ?? row).match, query);
		visible = false;
		assert.match((await run(name, args)).text, /visible catalog/);
		assert.equal(reads, 1);
		reads = 0;
		visible = true;
	}
});

test("retrieves all quality hits by kind in the visible page range", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "c".repeat(64);
	const pages = [
		"海。 。 。",
		"朝、、昼。\n。夕。 。",
		"a\0b\u0003c\u202e",
		"  ",
		"㍍ １２〇４",
		"ア口マ 〓 〔本）",
	];
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "t", folder: "" }],
		text: async () => {
			reads++;
			return { pages, citations: [1, 2, 3, 4, 5, 6] };
		},
	};
	const run = (name: string, a: object) =>
		execute(
			name,
			{ books: [id], from: 2, ...a },
			source,
			new AbortController().signal,
		);
	const read = async (name: string, a = {}) => {
		const r = await run(name, a);
		assert(r.ok);
		return JSON.parse(r.text);
	};
	for (const args of [
		{},
		{ kind: "typo" },
		{ kind: "number", books: ["b".repeat(64)] },
	])
		assert(!(await run("quality_hits", args)).ok);
	assert.equal(reads, 0);
	const summary = await read("quality");
	assert.equal(Object.keys(summary.counts).length, 8);
	for (const [kind, count] of Object.entries(summary.counts)) {
		const r = await read("quality_hits", { kind });
		assert.equal(r.total, count);
		assert.equal(r.pages, 1);
		assert.equal(r.coverage.selected, 5);
		for (const item of r.items) {
			const text = pages[item.page - 1];
			assert(text);
			if (kind !== "empty")
				assert.equal(text.slice(item.start, item.end), item.match);
		}
	}
	const d = await read("quality_hits", { kind: "doubled", take: 1, skip: 1 });
	assert.equal(d.items[0].match, "。\n。");
	assert.equal(d.items[0].record, "https://host/pages/2");
	assert.equal(d.next, 2);
});

test("compares printed marks and traces examples after validating the selection", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "c".repeat(64);
	let catalogs = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			catalogs++;
			return [{ id, title: "t", folder: "" }];
		},
		text: async () => ({
			pages: ["て」い てい", "て」い 海」山", "てい", "て」い"],
		}),
	};
	const run = (name: string, args: object) =>
		execute(
			name,
			{ books: [id], through: 3, ...args },
			source,
			new AbortController().signal,
		);
	for (const name of ["mark_contexts", "mark_hits"]) {
		for (const args of [
			{},
			{ mark: "*1234" },
			{ mark: "a" },
			{ mark: "」", right: "いい" },
			{ mark: "」", left: " " },
			{ mark: "」", script: "any" },
		]) {
			assert.match((await run(name, args)).text, /arguments/);
		}
	}
	assert.equal(catalogs, 0);
	const args = { mark: "」", script: "kana" };
	const r = await run("mark_contexts", { ...args, min: 2 });
	assert(r.ok);
	const v = JSON.parse(r.text);
	assert.equal(v.total, 1);
	const { marked, adjacent, left, right } = v.items[0];
	assert.deepEqual(
		[left, right, marked.count, adjacent.count],
		["て", "い", 2, 2],
	);
	const hits = await run("mark_hits", { mark: "」", left, right, take: 1 });
	assert(hits.ok);
	const p = JSON.parse(hits.text);
	assert.equal(p.next, 1);
	assert.equal(p.total, marked.count);
	assert.equal(p.items[0].start, marked.sample.start);
	assert.match(
		(await run("mark_contexts", { ...args, books: ["a".repeat(64)] })).text,
		/catalog/,
	);
});

test("rejects inconsistent selections and searches before any catalog read", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	let reads = 0;

	const source = {
		base: "",
		books: async () => {
			reads++;
			return [];
		},
		text: async () => null,
	};
	for (const [tool, args] of [
		["concordance", { query: "川", distance: 1 }],
		["quality", { from: 2, through: 1 }],
		["rank_pages", { query: "春", width: 2 }],
	] satisfies [string, unknown][]) {
		assert.deepEqual(
			await execute(tool, args, source, new AbortController().signal),
			{ ok: false, text: "Check the tool arguments." },
		);
		assert.equal(reads, 0, tool);
	}
});

test("validates quotation queries before reading and keeps each call within its scope", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "c".repeat(64);
	let reads = 0;
	const source = {
		base: "https://test/",
		books: async () => {
			reads++;
			return [{ id, title: "t", folder: "" }];
		},
		text: async () => ({
			pages: ["「猫", "花」", "𠮷『山』"],
			originals: { 2: "」花" },
			citations: [15, 16, 17],
		}),
	};
	const ctrl = new AbortController();
	const run = (tool: string, args: object) =>
		execute(tool, args, source, ctrl.signal);
	const spans = "quotation_spans",
		changes = "quote_changes";
	for (const tool of [spans, changes])
		for (const args of [
			{ kind: "missing" },
			{ through: 1, from: 3 },
			{ source: "other" },
			{ take: 21 },
		])
			assert.match((await run(tool, args)).text, /arguments/);
	assert.equal(reads, 0);
	const q = await run("analyze_batch", {
		calls: [
			{ tool: spans, arguments: { kind: "crossing" } },
			{ tool: changes, arguments: { through: 2 } },
		],
	});
	assert(q.ok);
	const [a, b] = JSON.parse(q.text).results;
	assert.equal(reads, 1);
	assert.equal(a.result.total, 1);
	assert.equal(a.result.items[0].closing.record, "https://test/pages/16");
	assert.equal(b.result.items[0].current.match, "花」");
	assert.equal(b.result.items[0].original.match, "」花");
	const range = await run(spans, { from: 2, kind: "close" });
	assert.equal(JSON.parse(range.text).items[0].opening, null);
	ctrl.abort();
	for (const tool of [spans, changes]) assert(!(await run(tool, {})).ok);
});

test("filters long quotations before pagination and preserves counts for the selection", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const source = {
		base: "local/",
		books: async () => [{ id: "c".repeat(64), title: "t", folder: "" }],
		text: async () => ({
			pages: ["「「例」川", "空", "風」「光", "池」「声", "山", "雨」"],
		}),
	};
	const run = (minPages: number, skip = 0) =>
		execute(
			"quotation_spans",
			{ kind: "crossing", minPages, skip, take: 1 },
			source,
			new AbortController().signal,
		);
	const first = await run(3);
	assert(first.ok);
	const v = JSON.parse(first.text);
	assert.equal(v.counts.paired, 4);
	assert.equal(v.counts.crossing, 3);
	assert.equal(v.total, 2);
	assert.equal(v.next, 1);
	assert.equal(v.items[0].pages, 3);
	const next = JSON.parse((await run(3, 1)).text);
	assert.equal(next.next, null);
	assert.equal(next.items[0].closing.page, 6);
	assert.equal(JSON.parse((await run(4)).text).total, 0);
	for (const n of [0, 2.5, 100001]) assert(!(await run(n)).ok);
});

test("checks ordered queries before fetching and traces a ranked phrase in the same selection", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "1".repeat(64);
	let reads = 0;
	const source = {
		base: "https://test/",
		books: async () => {
			reads++;
			return [{ id, title: "t", folder: "" }];
		},
		text: async () => ({
			pages: ["猫と猫と猫。", "猫と猫。"],
			citations: [3, 5],
		}),
	};
	const controller = new AbortController();
	const run = (name: string, args: object) =>
		execute(name, args, source, controller.signal);
	const list = "word_sequences",
		hits = "sequence_hits";
	for (const args of [
		{ query: "猫 猫" },
		{ query: "猫", width: 7 },
		{ query: "猫", width: 1 },
		{ query: "猫", min: 0 },
		{ query: "猫", field: "kana" },
	])
		assert.match((await run(list, args)).text, /arguments/);
	for (const terms of [[], ["猫"], ["猫", "犬 鳥"], Array(7).fill("猫")])
		assert.match((await run(hits, { terms })).text, /arguments/);
	assert.match(
		(await run("find_passages", { terms: ["猫", "猫"] })).text,
		/arguments/,
	);
	assert.equal(reads, 0);
	const result = await run(list, { query: "猫", width: 3, min: 2, through: 1 });
	assert(result.ok);
	const a = JSON.parse(result.text);
	assert.equal(a.coverage.selected, 1);
	const row = a.sequences[0];
	assert.equal(row.count, 2);
	assert.deepEqual(row.terms, ["猫", "と", "猫"]);
	const matches = await run(hits, {
		terms: row.terms,
		through: 1,
		skip: 1,
		take: 1,
	});
	assert(matches.ok);
	const b = JSON.parse(matches.text);
	assert.equal(b.total, row.count);
	assert.equal(b.hits[0].context.record, "https://test/pages/3");
	assert.equal(b.hits[0].context.start, 2);
	controller.abort();
	assert(!(await run(list, { query: "猫" })).ok);
});

test("checks a run query before loading the library and bounds the result", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	let reads = 0;
	const id = "9".repeat(64);
	const controller = new AbortController();
	const source = {
		base: "test/",
		books: async () => {
			reads++;
			return [{ id, title: "t", folder: "" }];
		},
		text: async () => ({
			pages: ["12 ーーーーーーーーーーーー", "が゙".repeat(300), "・".repeat(40)],
			citations: [1, 2, 3],
			originals: { 2: "※".repeat(15) },
		}),
	};
	const run = (args: object) =>
		execute("text_runs", args, source, controller.signal);
	for (const input of [
		{ min: 1 },
		{ min: 32000001 },
		{ kind: "same" },
		{ characters: "a\nb" },
		{ characters: " " },
		{ characters: "\uD800" },
		{ source: "text" },
	])
		assert.match((await run(input)).text, /arguments/);
	assert.equal(reads, 0);
	const r = await run({ through: 2 });
	assert(r.ok);
	const a = JSON.parse(r.text);
	assert.equal(a.coverage.selected, 2);
	assert.equal(a.total, 1);
	assert.equal(a.items[0].record, "test/pages/1");
	const one = JSON.parse(
		(await run({ from: 2, through: 2, source: "original", characters: "※" }))
			.text,
	);
	assert.equal(one.longest.length, 15);
	assert.equal(one.longest.source, "original");
	assert.equal(
		JSON.parse((await run({ kind: "repeated", from: 2 })).text).total,
		2,
	);
	assert.match(
		(
			await execute(
				"text_runs",
				{},
				{ ...source, base: "x".repeat(65536) },
				controller.signal,
			)
		).text,
		/64 KiB/,
	);
	controller.abort();
	assert(!(await run({})).ok);
});

test("compares cited readings in a batch and rejects invalid comparisons before any read", async () => {
	const { definitions, execute } = await import("../src/analysis/dispatch.mts");
	const name = "compare_ocr",
		book = "d".repeat(64);
	const shape = definitions.find((t) => t.name === name)?.inputSchema;
	assert(shape?.required.includes("readings"));
	let catalogs = 0,
		texts = 0;
	const revised = "春夏秋冬ロ昼夜朝夕結び本文末尾";
	const original = "春夏秋冬口昼夜朝夕本文末尾";
	let value = revised;
	const source = {
		base: "https://host/",
		books: async () => {
			catalogs++;
			return [{ id: book, title: "t", folder: "" }];
		},
		text: async () => {
			texts++;
			return { pages: [value, "second"], originals: { "1": original } };
		},
	};
	const readings = ["ink", "note"].map((engine) => ({ engine, text: revised }));
	const a = { book, page: 1, readings };
	const signal = new AbortController().signal;
	const run = (args: unknown) => execute(name, args, source, signal);
	const batch = (args: unknown) =>
		execute(
			"analyze_batch",
			{
				calls: [
					{ tool: "read_page", arguments: { book, page: 1 } },
					{ tool: name, arguments: args },
				],
			},
			source,
			signal,
		);
	const invalid = await batch({ ...a, readings: [readings[0], readings[0]] });
	assert.equal(invalid.text, "Check the tool arguments.");
	assert.equal(catalogs, 0);
	assert(!(await execute(name, a, source, AbortSignal.abort())).ok);
	assert.equal(catalogs, 0);
	const other = await run({ ...a, book: "e".repeat(64) });
	assert.match(other.text, /visible catalog/u);
	assert.equal(texts, 0);
	const data = await batch(a);
	assert(data.ok);
	assert.equal(texts, 1);
	const good = JSON.parse(data.text).results;
	assert.equal(good[1].result.total, 0);
	assert.equal(good[1].result.digest, good[0].result.digest);
	const imported = { ...a, source: "original", take: 1 };
	const first = JSON.parse((await run(imported)).text);
	assert.equal(first.total, 2);
	assert.equal(first.source, "original");
	assert.equal(first.next, 1);
	assert.equal(first.items[0].match, "口");
	assert.notEqual(first.digest, good[0].result.digest);
	const last = JSON.parse((await run({ ...imported, skip: first.next })).text);
	assert.equal(last.next, null);
	assert.equal(last.items[0].match, "");
	assert.equal(last.items[0].support[0].text, "結び");
	const huge = `x${"\u0301".repeat(513)}`;
	value = `夏秋冬春${huge}最初冬夏`;
	const edges = JSON.parse(
		(
			await run({
				...a,
				readings: readings.map((r) => ({
					...r,
					text: `夏秋冬春a${"\u0300".repeat(513)}最初冬夏`,
				})),
			})
		).text,
	);
	assert.equal(edges.items[0].match, null);
	assert.equal(edges.items[0].support[0].text, null);
	assert.equal(edges.items[0].after, "最初冬夏");
	assert.match((await run({ ...imported, page: 2 })).text, /imported/u);
	assert.match((await run({ ...a, page: 3 })).text, /page number/u);
	value = "𠮷".repeat(16384);
	assert((await run(a)).ok);
	value += "x";
	assert.match((await run(a)).text, /64 KiB/u);
});

test("checks one OCR coverage request in a batch and honors the selected source", async () => {
	const { definitions, execute } = await import("../src/analysis/dispatch.mts");
	const name = "ocr_gaps",
		book = "f".repeat(64),
		signal = AbortSignal.timeout(5000);
	assert(
		definitions
			.find((t) => t.name === name)
			?.inputSchema.required.includes("reading"),
	);
	let catalogs = 0,
		loads = 0;
	let text = "📖 ⾃己紹介末尾";
	const source = {
		base: "https://host/",
		books: async () => {
			catalogs++;
			return [{ id: book, title: "", folder: "" }];
		},
		text: async () => {
			loads++;
			return { pages: [text], originals: { "1": "単 語" } };
		},
	};
	const args = {
		book,
		page: 1,
		reading: { engine: "camera", text: "自己紹介文" },
		normalization: "NFKC",
	};
	const run = (extra: object = {}) =>
		execute(name, { ...args, ...extra }, source, signal);
	for (const bad of [
		{ page: 0 },
		{ side: "text" },
		{ min: 0 },
		{ reading: { engine: "c", text: "" } },
		{ source: "pdf" },
		{ normalization: "NFD" },
		{ path: "file" },
	])
		assert(!(await run(bad)).ok);
	assert(!(await execute(name, args, source, AbortSignal.abort())).ok);
	assert.equal(catalogs, 0);
	assert(!(await run({ book: "e".repeat(64) })).ok);
	assert.equal(loads, 0);
	const batch = await execute(
		"analyze_batch",
		{
			calls: [
				{ tool: name, arguments: args },
				{ tool: name, arguments: { ...args, skip: 2 } },
			],
		},
		source,
		signal,
	);
	assert(batch.ok);
	assert.equal(loads, 1);
	const [all, tail] = JSON.parse(batch.text).results;
	assert.deepEqual(tail.result.items, [all.result.items[2]]);
	assert.deepEqual(
		tail.result.items.map(
			(r: { side: string; match: string; before: string }) => [
				r.side,
				r.match,
				r.before,
			],
		),
		[["reading", "文", "自己紹介"]],
	);
	assert.equal(tail.result.next, null);
	assert.equal(
		JSON.parse((await run({ side: "reading", min: 2 })).text).total,
		0,
	);
	const raw = JSON.parse(
		(await run({ side: "page", source: "original" })).text,
	);
	assert.equal(raw.items[0].match, "単 語");
	assert.equal(raw.items[0].position, "whole");
	assert.notEqual(raw.digest, all.result.digest);
	text = "a".repeat(65536);
	assert.equal(JSON.parse((await run()).text).items[0].match, null);
	text += "b";
	assert.match((await run()).text, /64 KiB/u);
});

test("uses the requested match order for both reading tools and rejects unknown options before access", async () => {
	const { definitions, execute } = await import("../src/analysis/dispatch.mts");
	const book = "1".repeat(64),
		signal = AbortSignal.timeout(5000);
	const page = "LINK01234567口89abcd",
		text = "01234567ロ89abcdLINK";
	const readings = ["paper", "ink"].map((engine) => ({ engine, text }));
	const location = { book, page: 1 };
	let reads = 0,
		catalogs = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			catalogs++;
			return [{ id: book, title: "", folder: "" }];
		},
		text: async () => {
			reads++;
			return { pages: [page] };
		},
	};
	const calls = [
		{ tool: "compare_ocr", arguments: { ...location, readings } },
		{ tool: "ocr_gaps", arguments: { ...location, reading: readings[0] } },
	];
	for (const call of calls) {
		const schema = definitions.find((t) => t.name === call.tool)?.inputSchema;
		assert(schema && "alignment" in schema.properties);
		const invalid = await execute(
			call.tool,
			{ ...call.arguments, alignment: "any" },
			source,
			signal,
		);
		assert(!invalid.ok);
	}
	assert.equal(catalogs, 0);
	const batch = await execute(
		"analyze_batch",
		{
			calls: [
				...calls,
				...calls.map((c) => ({
					...c,
					arguments: { ...c.arguments, alignment: "longest" },
				})),
			],
		},
		source,
		signal,
	);
	assert(batch.ok);
	assert.equal(reads, 1);
	const [strict, none, compared, gaps] = JSON.parse(batch.text).results;
	assert.equal(strict.result.alignment, "strict");
	assert.equal(strict.result.total, 0);
	assert.equal(none.result.analysis.page.matched, 0);
	assert.equal(compared.result.alignment, "longest");
	assert.equal(compared.result.total, 1);
	assert.equal(compared.result.items[0].match, "口");
	assert.equal(compared.result.items[0].support[1].text, "ロ");
	assert.equal(gaps.result.digest, compared.result.digest);
	assert.equal(gaps.result.alignment, "longest");
	assert.equal(gaps.result.analysis.recovered, 8);
	assert.equal(gaps.result.analysis.crossed, 9);
	for (const result of compared.result.engines) {
		assert.equal(result.recovered, gaps.result.analysis.recovered);
		assert.equal(result.matched, gaps.result.analysis.page.matched);
		assert.equal(result.crossed, gaps.result.analysis.crossed);
	}
});

test("checks date filters and access before reading a page", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "date_mentions",
		book = "e".repeat(64);
	let lists = 0,
		reads = 0;
	const source = {
		base: "x/",
		books: async () => {
			lists++;
			return [{ id: book, title: "test", folder: "" }];
		},
		text: async () => {
			reads++;
			return {
				pages: ["令和元年", "昭3・２・3", "平成九年"],
				originals: { 2: "昭和3年2月35日" },
				citations: [1, 2, 3],
			};
		},
	};
	const call = (args: object) =>
		execute(name, args, source, new AbortController().signal);
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	for (const v of [
		{ year: -1 },
		{ era: "昭" },
		{ month: 10000 },
		{ day: 1.5 },
		{ range: "invalid" },
		{ format: "date" },
		{ source: "copy" },
		{ from: 3, through: 2 },
		{ convert: true },
	])
		assert.match((await call(v)).text, /arguments/);
	assert.equal(lists, 0);
	assert(!(await call({ books: [book, "c".repeat(64)] })).ok);
	assert.equal(reads, 0);
	const a = JSON.parse((await call({ from: 2, through: 2 })).text);
	assert.equal(a.coverage.selected, 1);
	assert.equal(a.total, 1);
	assert.equal(a.items[0].record, "x/pages/2");
	assert.equal(a.items[0].match, "昭3・２・3");
	const fields = {
		books: [book],
		source: "original",
		range: "out_of_range",
		era: "昭和",
		year: 3,
		month: 2,
		day: 35,
		format: "marked",
	};
	const b = JSON.parse((await call(fields)).text);
	assert.equal(b.items[0].match, "昭和3年2月35日");
	assert.deepEqual(b.items[0].outside, ["day"]);
	for (const v of [{ day: 1 }, { format: "compact" }, { range: "in_range" }])
		assert.equal(JSON.parse((await call({ ...fields, ...v })).text).total, 0);
});

test("selects a date by the second printed year and distinguishes annual labels", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "e".repeat(64);
	const text =
		"令和2年度 令和二年 ２０２０（令和二）年五月六日 2020年5月 令和二(0000)年";
	const source = {
		base: "x",
		books: async () => [{ id: book, title: "t", folder: "" }],
		text: async () => ({ pages: [text] }),
	};
	async function read(args: object) {
		const r = await execute(
			"date_mentions",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok);
		return JSON.parse(r.text);
	}
	const a = await read({ unmarkedYear: 2020 });
	assert.equal(a.total, 2);
	const b = await read({ unmarkedYear: 2020, era: "令和", year: 2 });
	assert.equal(b.total, 1);
	assert.equal(b.items[0].match, "２０２０（令和二）年五月六日");
	assert.equal(b.items[0].precision, "day");
	assert.equal((await read({ precision: "month" })).total, 1);
	assert.equal((await read({ precision: "year" })).total, 2);
	assert.equal(
		(await read({ precision: "fiscal" })).items[0].match,
		"令和2年度",
	);
	assert.deepEqual((await read({ range: "out_of_range" })).items[0].outside, [
		"unmarkedYear",
	]);
});

test("keeps wrapped dates separate and never joins pages", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "d".repeat(64);
	const source = {
		base: "y",
		books: async () => [{ id, title: "t", folder: "" }],
		text: async () => ({
			pages: ["昭和一\n二年五月　明治四十", "二年 明治元年"],
			originals: { 1: "令和三年\r\n五月十日" },
		}),
	};
	const call = (args: object) =>
		execute("date_mentions", args, source, new AbortController().signal);
	assert.equal(JSON.parse((await call({})).text).total, 1);
	const one = await call({ line: "wrapped" });
	assert(one.ok);
	const a = JSON.parse(one.text);
	assert.equal(a.total, 1);
	assert.equal(a.items[0].year, 12);
	assert.equal(a.items[0].match, "昭和一\n二年五月");
	const b = JSON.parse(
		(await call({ line: "wrapped", source: "original", day: 10 })).text,
	);
	assert.equal(b.items[0].match, "令和三年\r\n五月十日");
	assert(!(await call({ line: "merge" })).ok);
});

test("validates optional passage phrases before reading any book", async () => {
	const { semanticSearch, InputError } = await import(
		"../src/analysis/search.mts"
	);
	const { inputSchema } = semanticSearch.info;
	assert.deepEqual(
		inputSchema.properties.contains,
		inputSchema.properties.query,
	);
	assert(!inputSchema.required.includes("contains"));
	for (const contains of [
		"",
		null,
		1,
		false,
		["山"],
		"𠮷".repeat(121),
		" \u200b",
		"\ud800",
	]) {
		assert.throws(
			() => semanticSearch.prepare({ query: "海", contains }),
			InputError,
		);
	}
	assert.throws(() => semanticSearch.prepare({ contains: "海" }), InputError);
	assert.throws(
		() =>
			semanticSearch.prepare({
				query: "海",
				contains: "ぞら",
				model: "private",
			}),
		InputError,
	);
	for (const ranking of ["hybrid", "nearest"]) {
		assert.doesNotThrow(() =>
			semanticSearch.prepare({
				query: "海",
				contains: "𠮷".repeat(120),
				ranking,
			}),
		);
		assert.doesNotThrow(() => semanticSearch.prepare({ query: "海", ranking }));
	}
});
