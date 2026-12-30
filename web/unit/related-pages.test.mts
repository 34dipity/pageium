import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { EmbeddedPages, pageKey } from "../src/embedded-pages.mts";
import { loadModel } from "../src/embedding.mts";
import { LibraryText } from "../src/library-text.mts";
import { dimensions, isRelated, splitPassages } from "../src/related-pages.mts";

const run = promisify(execFile);
const root = mkdtempSync(join(tmpdir(), "pageium-related-"));
after(() => rmSync(root, { recursive: true, force: true }));

// The similarity to the first axis equals the requested value.
function vectorAt(...similarities: number[]): Float32Array {
	const vectors = new Float32Array(similarities.length * dimensions);
	for (const [index, similarity] of similarities.entries()) {
		vectors[index * dimensions] = similarity;
		vectors[index * dimensions + 1] = Math.sqrt(1 - similarity ** 2);
	}
	return vectors;
}

test("splits a page into overlapping passages that keep every character", () => {
	assert.deepEqual(splitPassages(" \n\u200b"), []);
	assert.deepEqual(splitPassages("ＡＢＣ\n 鍵"), ["ABC 鍵"]);
	const text = Array.from({ length: 800 }, (_, index) =>
		String.fromCodePoint(0x20000 + index),
	).join("");
	const passages = splitPassages(text);
	assert.deepEqual(
		passages.map((passage) => Array.from(passage).length),
		[400, 400, 128],
	);
	assert.equal(
		passages
			.map((passage, index) =>
				Array.from(passage)
					.slice(index ? 64 : 0)
					.join(""),
			)
			.join(""),
		text,
	);
	assert.equal(splitPassages("a".repeat(400)).length, 1);
});

test("needs a close meaning, or a fairly close one with shared words", () => {
	for (const [question, close] of [
		["鍵をどう配るか", 0.865],
		["how do I share a key", 0.82],
		["netw ", 0.865],
	] as const) {
		const related = (meaning: number, mentioned: number) =>
			isRelated(question, { meaning, mentioned });
		assert.ok(related(close + 0.005, 0));
		assert.ok(related(close - 0.01, 0.6));
		assert.ok(!related(close - 0.01, 0.4));
		assert.ok(!related(close - 0.02, 1));
	}
});

test("ranks related pages of the selected books by meaning and shared words", () => {
	const pages = {
		a: ["証明書の失効", "攻撃の手口", "", "未処理"],
		b: [`${"序文".repeat(200)}鍵の失効を確かめる`],
		other: ["証明書の失効リスト"],
	};
	const vectors = new Map([
		[pageKey(pages.a[0] ?? ""), vectorAt(0.87)],
		[pageKey(pages.a[1] ?? ""), vectorAt(0.8)],
		[pageKey(pages.b[0] ?? ""), vectorAt(0.7, 0.9)],
		[pageKey(pages.other[0] ?? ""), vectorAt(0.99)],
	]);
	const library = new LibraryText();
	for (const [book, text] of Object.entries(pages)) library.add(book, text);
	const query = {
		query: "証明書は失効するか",
		books: ["b", "a", "absent"],
		offset: 0,
		limit: 30,
	};
	assert.equal(library.embed({ get: () => null }), false);
	assert.deepEqual(library.relate(query, vectorAt(1)), []);
	assert.equal(library.embed({ get: (key) => vectors.get(key) ?? null }), true);
	const hits = library.relate(query, vectorAt(1));
	assert.deepEqual(
		hits.map(({ book, page, match }) => [book, page, match]),
		[
			["a", 1, ""],
			["b", 1, ""],
		],
	);
	assert.equal(hits[0]?.before, "証明書の失効");
	assert.match(hits[1]?.before ?? "", /^….*鍵の失効を確かめる$/u);
});

test("keeps the embeddings of unchanged text and removes the rest", () => {
	const path = join(root, "embedded.sqlite3");
	const store = new EmbeddedPages(path, false);
	const kept = pageKey("公開鍵\nの 配布");
	const stored = vectorAt(0.25, 0.5);
	store.add(kept, stored);
	store.add(pageKey("古い本文"), vectorAt(1));
	const db = new DatabaseSync(path);
	db.exec(
		"INSERT INTO embedded_pages VALUES('other-model', 'previous', x'00')",
	);
	store.retain(new Set([pageKey("公開鍵 の　配布"), pageKey("新しい本文")]));
	const left = db.prepare("SELECT page FROM embedded_pages").all();
	assert.deepEqual(
		left.map(({ page }) => page),
		[kept],
	);
	db.close();
	assert.deepEqual(new EmbeddedPages(path, true).get(kept), stored);
});

test("records page problems during preparation without storing excerpts", async () => {
	const text = join(root, "proofread.sqlite3");
	const db = new DatabaseSync(text);
	db.exec(
		"CREATE TABLE book_pages(book TEXT PRIMARY KEY, extractor TEXT NOT NULL, body BLOB)",
	);
	const pages = [
		"文中のマイク口ホン、、次の行。。",
		"",
		"判読〓能",
		"説明。。。",
		"電力会社",
		"「国立国□図書館』",
		"【「第一部」】□確認□次の欄",
		"続き」次の「引用は次ページ",
		"『資料（索引〕』",
	];
	db.prepare("INSERT INTO book_pages VALUES('book','current',?)").run(
		gzipSync(JSON.stringify({ pages })),
	);
	const check = () =>
		run(process.execPath, [
			fileURLToPath(new URL("../src/embed-library.mts", import.meta.url)),
			text,
			"current",
			join(root, "unused.sqlite3"),
			join(root, "no-model"),
			"complete",
		]);
	const { stdout, stderr } = await check();
	assert.equal(stdout + stderr, "");
	assert.ok(
		db
			.prepare("SELECT name FROM sqlite_schema WHERE name='page_findings'")
			.get(),
	);
	const report = db.prepare("SELECT * FROM page_findings ORDER BY page, kind");
	assert.deepEqual(
		report.all().map((row) => ({ ...row })),
		[
			{ book: "book", page: 1, kind: "doubled", occurrences: 2 },
			{ book: "book", page: 1, kind: "lookalike", occurrences: 1 },
			{ book: "book", page: 2, kind: "empty", occurrences: 1 },
			{ book: "book", page: 3, kind: "unreadable", occurrences: 1 },
			{ book: "book", page: 6, kind: "bracket", occurrences: 1 },
			{ book: "book", page: 6, kind: "unreadable", occurrences: 1 },
			{ book: "book", page: 9, kind: "bracket", occurrences: 1 },
		],
	);
	db.exec("UPDATE book_pages SET extractor='obsolete'");
	await check();
	assert.deepEqual(report.all(), []);
	db.close();
});

test("checks an existing text database without a model or an extractor revision", async () => {
	const text = join(root, "offline.sqlite3");
	const db = new DatabaseSync(text);
	db.exec(
		"CREATE TABLE book_pages(book TEXT PRIMARY KEY, extractor TEXT NOT NULL, body BLOB)",
	);
	const add = db.prepare("INSERT INTO book_pages VALUES(?,?,?)");
	for (const [book, page] of [
		["a", "本文。。"],
		["b", "判読〓能"],
	] as const)
		add.run(book, book, gzipSync(JSON.stringify({ pages: [page] })));
	add.run("locked", "a", null);
	const books = db.prepare("SELECT * FROM book_pages ORDER BY book").all();
	const check = await run(process.execPath, [
		fileURLToPath(new URL("../src/embed-library.mts", import.meta.url)),
		text,
		"--check-only",
	]).then(
		() => true,
		() => false,
	);
	assert.equal(check, true);
	assert.deepEqual(
		db.prepare("SELECT * FROM book_pages ORDER BY book").all(),
		books,
	);
	assert.deepEqual(
		db
			.prepare("SELECT book, kind FROM page_findings ORDER BY book")
			.all()
			.map(({ book, kind }) => [book, kind]),
		[
			["a", "doubled"],
			["b", "unreadable"],
		],
	);
	db.close();
});

test("rechecks only books whose prepared text has changed", async () => {
	const text = join(root, "replace.sqlite3");
	const db = new DatabaseSync(text);
	db.exec(
		"CREATE TABLE book_pages(book TEXT PRIMARY KEY, extractor TEXT NOT NULL, body BLOB)",
	);
	const write = (book: string, page: string) =>
		db
			.prepare("INSERT OR REPLACE INTO book_pages VALUES(?,'current',?)")
			.run(book, gzipSync(JSON.stringify({ pages: [page] })));
	const check = () =>
		run(process.execPath, [
			fileURLToPath(new URL("../src/embed-library.mts", import.meta.url)),
			text,
			"current",
			join(root, "unused.sqlite3"),
			join(root, "no-model"),
			"complete",
		]);
	write("a", "マイク口ホン");
	write("b", "文末。。");
	await check();
	db.exec(`CREATE TABLE changes(book TEXT);
		CREATE TRIGGER record_check AFTER INSERT ON page_findings BEGIN
			INSERT INTO changes VALUES (NEW.book);
		END`);
	write("b", "2O24");
	await check();
	assert.deepEqual(
		db
			.prepare("SELECT book FROM changes")
			.all()
			.map((row) => row.book),
		["b"],
	);
	assert.equal(
		db.prepare("SELECT kind FROM page_findings WHERE book='b'").get()?.kind,
		"number",
	);
	db.exec("DELETE FROM book_pages WHERE book='b'");
	await check();
	assert.equal(db.prepare("SELECT book FROM page_findings").get()?.book, "a");
	assert.equal(
		db.prepare("SELECT count(*) AS n FROM page_findings").get()?.n,
		1,
	);
	db.close();
});

test("embeds nothing without a model and keeps stored pages with a damaged one", async () => {
	const text = join(root, "book-text.sqlite3");
	const db = new DatabaseSync(text);
	db.exec(
		"CREATE TABLE book_pages(book TEXT PRIMARY KEY, extractor TEXT NOT NULL, body BLOB)",
	);
	db.prepare("INSERT INTO book_pages VALUES('a', 'current', ?)").run(
		gzipSync(JSON.stringify({ pages: ["既存", "追加"] })),
	);
	db.close();
	const model = join(root, "semantic");
	const pages = join(root, "pages.sqlite3");
	const script = new URL("../src/embed-library.mts", import.meta.url);
	const embed = () =>
		run(process.execPath, [
			fileURLToPath(script),
			text,
			"current",
			pages,
			model,
			"complete",
		]);
	await embed();
	assert.equal(existsSync(pages), false);

	const key = pageKey("既存");
	new EmbeddedPages(pages, false).add(key, vectorAt(1));
	mkdirSync(model);
	for (const name of ["model.onnx", "tokenizer.json", "tokenizer_config.json"])
		writeFileSync(join(model, name), "{}");
	await assert.rejects(embed());
	await assert.rejects(loadModel(model, 1), /Unexpected contents/);
	assert.deepEqual(new EmbeddedPages(pages, true).keys(), new Set([key]));
});

test("starts the runtime without its telemetry", async () => {
	const home = join(root, "home");
	mkdirSync(home);
	const module = new URL("../src/embedding.mts", import.meta.url).href;
	const { stdout, stderr } = await run(
		process.execPath,
		[
			"--input-type=module",
			"--eval",
			`const { openRuntime } = await import(${JSON.stringify(module)});
			 await openRuntime(new Uint8Array([0]), 1).catch(() => console.log("refused"));`,
		],
		{ env: { PATH: process.env.PATH, HOME: home } },
	);
	assert.equal(stdout, "refused\n");
	assert.doesNotMatch(stderr, /telemetry/i);
	assert.deepEqual(readdirSync(home), []);
});

test("tracks the winning passage position in normalized Unicode code points", async () => {
	const { rankPages } = await import("../src/related-pages.mts");
	const text = "𠮷".repeat(510);
	const passages = splitPassages(text).map((t) => ({ text: t, folded: t }));
	const [hit] = rankPages("山", vectorAt(1), [
		{ folded: text, passages, vectors: vectorAt(0.4, 0.95) },
	]);
	assert(hit && "character" in hit);
	assert.equal(hit.character, 336);
	assert.equal(hit.passage, Array.from(text).slice(336).join(""));
});

test("recovers malformed vector rows during preparation without losing intact pages", async () => {
	const { prepare } = await import("../src/analysis/prepare-vectors.mts");
	const { lookup } = await import("../src/analysis/vectors.mts");
	const path = join(root, "damaged-rows.sqlite3");
	const store = new EmbeddedPages(path, false);
	const texts = ["空", "雲", "星", "海"];
	for (const t of texts) store.add(pageKey(t), vectorAt(1));
	const raw = new DatabaseSync(path);
	raw
		.prepare("UPDATE embedded_pages SET vectors='bad' WHERE page=?")
		.run(pageKey("空"));
	raw
		.prepare("UPDATE embedded_pages SET vectors=x'0001' WHERE page=?")
		.run(pageKey("雲"));
	raw
		.prepare(
			"UPDATE embedded_pages SET vectors=9223372036854775807 WHERE page=?",
		)
		.run(pageKey("星"));
	raw.close();
	const pages = texts.map((text, i) => ({
		text,
		book: "b",
		url: "u",
		page: i + 1,
	}));
	const library = new LibraryText();
	library.add("b", texts);
	const rebuilt = new Map<string, Float32Array>();
	try {
		const result = await prepare(
			pages,
			{ add: (k, v) => rebuilt.set(k, v) },
			store,
			async () => vectorAt(0.5),
		).catch(() => null);
		assert.deepEqual(result, { embedded: 3, reused: 1, passages: 4 });
		assert.equal(rebuilt.size, 4);
		assert(library.embed(store));
		assert.deepEqual(
			library
				.relate({ query: "海", books: ["b"], limit: 4, offset: 0 }, vectorAt(1))
				.map((h) => h.page),
			[4],
		);
		for (const p of pages.slice(0, 3)) assert.throws(() => lookup([p], store));
	} finally {
		store.close();
	}
});

test("prevents damaged embeddings from displacing a valid reader result", () => {
	const library = new LibraryText();
	const pages = ["森", "林", "山", "土", "海"];
	library.add("b", pages);
	const rows = [
		vectorAt(1).map(() => NaN),
		vectorAt(1).map((v) => 2 * v),
		vectorAt(1, 1),
		vectorAt(1).map(() => Infinity),
		vectorAt(0.93),
	];
	assert(library.embed({ get: () => rows.shift() ?? null }));
	const query = { query: "青", books: ["b"], limit: 8, offset: 0 };
	assert.deepEqual(
		library.relate(query, vectorAt(1)).map((hit) => hit.page),
		[5],
	);
	assert.equal(library.search({ ...query, query: "林" }).total, 1);
});
