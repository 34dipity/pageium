import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync, gzipSync } from "node:zlib";
import { isRecord, isStrings } from "./prepared-text.mts";

function review(db: DatabaseSync, batch: unknown) {
	assert(Array.isArray(batch) && batch.length);
	db.exec("BEGIN IMMEDIATE");
	const read = db.prepare("SELECT body FROM book_pages WHERE book=?");
	const save = db.prepare("UPDATE book_pages SET body=? WHERE book=?");
	const seen = new Set<string>();
	for (const edit of batch) {
		assert(isRecord(edit));
		const { book, page, text, before } = edit;
		assert(typeof book === "string" && /^[a-f0-9]{64}$/.test(book));
		assert(typeof page === "number" && Number.isSafeInteger(page) && page > 0);
		const key = `${book}:${page}`;
		assert(!seen.has(key) && typeof text === "string");
		seen.add(key);
		const body = read.get(book)?.body;
		assert(body instanceof Uint8Array);
		const data: unknown = JSON.parse(gunzipSync(body).toString());
		assert(isRecord(data) && isStrings(data.pages));
		const raw = data.pages[page - 1];
		assert(raw !== undefined);
		assert.equal(createHash("sha256").update(raw).digest("hex"), before);
		data.originals ??= {};
		const { originals } = data;
		assert(isRecord(originals));
		originals[page] ??= raw;
		const source = originals[page];
		assert(typeof source === "string" && (source === text || text.trim()));
		if (text === source) delete originals[page];
		if (!Object.keys(originals).length) delete data.originals;
		data.pages[page - 1] = text;
		const json = JSON.stringify(data);
		assert(Buffer.byteLength(json) <= 32 * 1024 * 1024);
		save.run(gzipSync(json), book);
	}
	db.exec("COMMIT");
}

let db: DatabaseSync | undefined;
try {
	const path = process.argv[2];
	assert(path && statSync(path).isFile());
	db = new DatabaseSync(path, { timeout: 3000 });
	review(db, JSON.parse(readFileSync(0, "utf8")));
} catch {
	console.error("Review failed. Check the database and page readings.");
	process.exitCode = 1;
} finally {
	db?.close();
}
