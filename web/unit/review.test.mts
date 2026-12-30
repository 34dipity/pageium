import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { PreparedText } from "../src/prepared-text.mts";

test("reviews pages atomically and restores their first readings", (t) => {
	const root = mkdtempSync(join(tmpdir(), "pageium-review-"));
	const path = join(root, "text.sqlite3");
	const db = new DatabaseSync(path);
	t.after(() => {
		db.close();
		rmSync(root, { recursive: true, force: true });
	});
	db.exec(
		"CREATE TABLE book_pages(book TEXT PRIMARY KEY, extractor TEXT, body BLOB)",
	);
	const book = "a".repeat(64);
	const body = { version: "reader", pages: ["紙。。", "字。。"] };
	db.prepare("INSERT INTO book_pages VALUES(?,?,?)").run(
		book,
		"pdf",
		gzipSync(JSON.stringify(body)),
	);
	const script = fileURLToPath(new URL("../src/review.mts", import.meta.url));
	const run = (...edits: unknown[]) =>
		spawnSync(process.execPath, [script, path], {
			input: JSON.stringify(edits),
		}).status;
	const edit = (page: number, raw: string, text: string) => ({
		book,
		page,
		before: createHash("sha256").update(raw).digest("hex"),
		text,
	});
	const first = edit(1, "紙。。", "紙。");
	const read = () => new PreparedText(path, "pdf").pages(book);
	assert.notEqual(run(first, edit(2, "古い", "字。")), 0);
	assert.notEqual(run(first, first), 0);
	assert.notEqual(run({ ...first, page: 0 }), 0);
	assert.deepEqual(read(), body.pages);
	assert.equal(run(first), 0);
	assert.notEqual(run(first), 0);
	assert.deepEqual(read(), ["紙。", "字。。"]);
	assert.equal(run(edit(1, "紙。", "一枚の紙。")), 0);
	const bytes = db.prepare("SELECT body FROM book_pages").get()?.body;
	assert.ok(bytes instanceof Uint8Array);
	assert.deepEqual(JSON.parse(gunzipSync(bytes).toString()).originals, {
		"1": "紙。。",
	});
	assert.equal(run(edit(1, "一枚の紙。", "紙。。")), 0);
	assert.deepEqual(read(), body.pages);
});
