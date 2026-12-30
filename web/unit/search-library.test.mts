import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { LibraryText } from "../src/library-text.mts";

const script = fileURLToPath(
	new URL("../src/search-library.mts", import.meta.url),
);

test("lists exact spellings before other spellings in the requested book order", () => {
	const library = new LibraryText();
	library.add("a", ["サーバの設定", "", "サーバーの設定"]);
	library.add("b", ["サーバーの監視"]);
	library.add("blank", ["", " \n"]);
	const all = library.search({
		query: "サーバー",
		books: ["b", "blank", "absent", "a"],
		offset: 0,
		limit: 30,
	});
	assert.equal(all.searched, 2);
	assert.equal(all.total, 3);
	assert.deepEqual(
		all.hits.map(({ book, page, match }) => [book, page, match]),
		[
			["b", 1, "サーバー"],
			["a", 3, "サーバー"],
			["a", 1, "サーバ"],
		],
	);
	const second = library.search({
		query: "サーバー",
		books: ["a"],
		offset: 1,
		limit: 1,
	});
	assert.equal(second.total, 2);
	assert.deepEqual(
		second.hits.map(({ page }) => page),
		[1],
	);
});

test("matches historical spellings after exact hits and respects quotes", () => {
	const library = new LibraryText();
	library.add("a", ["炭坑のマラリヤ", "炭鉱のマラリア", "炭鉱のマラリヤ"]);
	const search = (query: string) =>
		library.search({ query, books: ["a"], offset: 0, limit: 10 }).hits;
	assert.deepEqual(
		search("炭鉱のマラリア").map(({ page, match }) => [page, match]),
		[
			[2, "炭鉱のマラリア"],
			[1, "炭坑のマラリヤ"],
			[3, "炭鉱のマラリヤ"],
		],
	);
	assert.deepEqual(
		search("炭坑のマラリヤ").map(({ page }) => page),
		[1, 2, 3],
	);
	assert.equal(search("「炭鉱のマラリア」").length, 1);
	assert.equal(search("炭[鉱坑]").length, 0);
});

test("finds misread katakana while keeping the spelling on the page", () => {
	const library = new LibraryText();
	library.add("a", [
		"文中のマイク口ホン",
		"マイクロホン",
		"電力タログ",
		"力タログ",
	]);
	const search = (query: string) =>
		library.search({ query, books: ["a"], offset: 0, limit: 10 }).hits;
	assert.deepEqual(
		search("マイクロホン").map(({ page, match }) => [page, match]),
		[
			[2, "マイクロホン"],
			[1, "マイク口ホン"],
		],
	);
	assert.deepEqual(
		search("カタログ").map(({ page }) => page),
		[4],
	);
	assert.equal(search("「マイクロホン」").length, 1);
	assert.equal(search("ロホ").length, 1);
});

test("keeps the original marks and offsets around doubled punctuation", () => {
	const library = new LibraryText();
	library.add("a", [
		"先、、𠮷の説明。。\n次の項",
		"説明。次の項",
		"説明。。。次の項",
	]);
	const search = (query: string) =>
		library.search({ query, books: ["a"], offset: 1, limit: 1 });
	const result = search("説明。次の項");
	assert.equal(result.total, 2);
	assert.deepEqual(result.hits, [
		{
			book: "a",
			page: 1,
			before: "先、、𠮷の",
			match: "説明。。 次の項",
			after: "",
		},
	]);
	assert.equal(search('"説明。次の項"').total, 1);
});

test("keeps numbers out of suspected readings while retaining exact matches", () => {
	const library = new LibraryText();
	library.add("a", [
		"1。。2",
		"1。2",
		"マイク口ホン３",
		"一、、二",
		"\u0661。。\u0662",
		"説明。。次の項",
	]);
	const pages = (query: string) =>
		library
			.search({ query, books: ["a"], offset: 0, limit: 10 })
			.hits.map(({ page }) => page);
	assert.deepEqual(pages("１。２"), [2]);
	assert.deepEqual(pages("マイクロホン3"), []);
	assert.deepEqual(pages("一、二"), []);
	assert.deepEqual(pages("\u0661。\u0662"), []);
	assert.deepEqual(pages("説明。次の項"), [6]);
});

test("requires three intact characters on each side of a single gap", () => {
	const library = new LibraryText();
	library.add("a", [
		"国立国図書館の資料",
		"国立国〓図書館",
		"国立国会会図書館",
		"国立会図書館",
		"国立国会図館",
		"国立国図館",
		"国立国会図書館",
		"番号1235678",
	]);
	library.add("outside", ["国立国図書館"]);
	const search = (query: string) =>
		library.search({ query, books: ["a"], offset: 0, limit: 10 }).hits;
	assert.deepEqual(
		search("国立国会図書館").map(({ page, match }) => [page, match]),
		[
			[7, "国立国会図書館"],
			[1, "国立国図書館"],
			[2, "国立国〓図書館"],
			[3, "国立国会会図書館"],
		],
	);
	assert.equal(search('"国立国会図書館"').length, 1);
	assert.equal(search("国立国会図書").length, 1);
	assert.equal(search("番号12345678").length, 0);
});

test("follows books that the server prepares, replaces, and removes", async () => {
	const root = mkdtempSync(join(tmpdir(), "pageium-library-"));
	const path = join(root, "book-text.sqlite3");
	const db = new DatabaseSync(path);
	db.exec(
		"CREATE TABLE book_pages(book TEXT PRIMARY KEY, extractor TEXT NOT NULL, body BLOB)",
	);
	const store = (book: string, extractor: string, pages: string[] | null) =>
		db
			.prepare("INSERT OR REPLACE INTO book_pages VALUES(?,?,?)")
			.run(book, extractor, pages && gzipSync(JSON.stringify({ pages })));
	store("kept", "current", ["公開鍵の配布"]);
	store("stale", "previous", ["公開鍵の失効"]);
	store("locked", "current", null);
	db.exec("INSERT INTO book_pages VALUES('damaged', 'current', x'1f8b')");
	const child = spawn(
		process.execPath,
		[script, path, "current", join(root, "pages"), join(root, "model")],
		{ stdio: ["pipe", "pipe", "ignore"] },
	);
	const lines = createInterface({ input: child.stdout })[
		Symbol.asyncIterator
	]();
	const ask = async (request: unknown) => {
		child.stdin.write(`${JSON.stringify(request)}\n`);
		return JSON.parse((await lines.next()).value ?? "");
	};
	const books = ["kept", "stale", "locked", "damaged", "added"];
	const query = { query: "公開鍵", books, offset: 0, limit: 30 };
	try {
		assert.deepEqual(await ask(query), {
			searched: 1,
			total: 1,
			related: false,
			hits: [
				{ book: "kept", page: 1, before: "", match: "公開鍵", after: "の配布" },
			],
		});
		store("added", "current", ["表紙", "公開鍵の検証"]);
		const added = await ask(query);
		assert.equal(added.searched, 2);
		assert.deepEqual(
			added.hits.map((hit: { book: string; page: number }) => [
				hit.book,
				hit.page,
			]),
			[
				["kept", 1],
				["added", 2],
			],
		);
		assert.deepEqual(await ask({ ...query, query: "鍵をどう配るか" }), {
			searched: 2,
			total: 0,
			related: false,
			hits: [],
		});
		assert.equal(await ask({ query: "公開鍵" }), null);
		store("kept", "current", ["マイク口ホン"]);
		assert.equal(
			(await ask({ ...query, query: "マイクロホン" })).hits[0]?.match,
			"マイク口ホン",
		);
		assert.equal((await ask(query)).total, 1);
		store("damaged", "current", ["修復した本文"]);
		assert.equal(
			(await ask({ ...query, query: "修復" })).hits[0]?.book,
			"damaged",
		);
		db.exec("DELETE FROM book_pages WHERE book='kept'");
		assert.equal((await ask({ ...query, query: "マイクロホン" })).total, 0);
		assert.equal((await ask(query)).total, 1);
	} finally {
		child.kill();
		db.close();
		rmSync(root, { recursive: true, force: true });
	}
});
