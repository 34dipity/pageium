import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { setPriority } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { EmbeddedPages, pageKey } from "./embedded-pages.mts";
import { fold } from "./page-text.mts";
import { PreparedText } from "./prepared-text.mts";
import { findings } from "./recognition.mts";
import { dimensions, splitPassages } from "./related-pages.mts";

// Threads inherit the priority of the thread that starts them.
setPriority(0, 19);

const [textPath, extractor, pagesPath, model, scope] = process.argv.slice(2);
const checkOnly = extractor === "--check-only";
if (
	!textPath ||
	!extractor ||
	(checkOnly ? pagesPath !== undefined : !pagesPath || !model)
)
	throw new Error("Missing text database, revision, page database, or model");

async function embedPages(
	store: EmbeddedPages,
	model: string,
	pages: ReadonlyMap<string, string[]>,
): Promise<void> {
	const { embedPassage, loadModel } = await import("./embedding.mts");
	const embed = await loadModel(model, 2);
	for (const [key, passages] of pages) {
		const vectors = new Float32Array(passages.length * dimensions);
		for (const [index, passage] of passages.entries())
			vectors.set(await embedPassage(embed, passage), index * dimensions);
		store.add(key, vectors);
	}
}

function checkPages(path: string, text: PreparedText): void {
	const rules = createHash("sha256")
		.update(readFileSync(new URL("page-text.mts", import.meta.url)))
		.update(readFileSync(new URL("recognition.mts", import.meta.url)))
		.digest("hex");
	const db = new DatabaseSync(path, { timeout: 3000 });
	try {
		db.exec(`BEGIN IMMEDIATE;
			CREATE TABLE IF NOT EXISTS page_findings(
				book TEXT NOT NULL, page INTEGER NOT NULL, kind TEXT NOT NULL,
				occurrences INTEGER NOT NULL, PRIMARY KEY(book, page, kind)
			) STRICT;
			CREATE TABLE IF NOT EXISTS checked_books(
				book TEXT PRIMARY KEY, revision TEXT NOT NULL
			) STRICT`);
		const books = text.books();
		const remove = db.prepare("DELETE FROM page_findings WHERE book=?");
		const forget = db.prepare("DELETE FROM checked_books WHERE book=?");
		for (const { book } of db
			.prepare(
				"SELECT book FROM checked_books UNION SELECT book FROM page_findings",
			)
			.all()) {
			if (typeof book !== "string" || books.has(book)) continue;
			remove.run(book);
			forget.run(book);
		}
		const previous = db.prepare(
			"SELECT revision FROM checked_books WHERE book=?",
		);
		const checked = db.prepare(
			"INSERT OR REPLACE INTO checked_books VALUES(?,?)",
		);
		const insert = db.prepare("INSERT INTO page_findings VALUES(?,?,?,?)");
		for (const book of books) {
			const snapshot = text.snapshot(book);
			if (!snapshot) continue;
			const revision = rules + snapshot.digest;
			if (previous.get(book)?.revision === revision) continue;
			remove.run(book);
			for (const [index, page] of snapshot.pages().entries())
				for (const [kind, count] of Object.entries(findings(fold(page))))
					if (count) insert.run(book, index + 1, kind, count);
			checked.run(book, revision);
		}
		db.exec("COMMIT");
	} finally {
		db.close();
	}
}

const text = new PreparedText(textPath, checkOnly ? null : extractor);
checkPages(textPath, text);
if (pagesPath && model && existsSync(join(model, "model.onnx"))) {
	const store = new EmbeddedPages(pagesPath, false);
	const stored = store.keys();
	const current = new Set<string>();
	const missing = new Map<string, string[]>();
	for (const book of text.books())
		for (const page of text.pages(book)) {
			const key = pageKey(page);
			if (current.has(key)) continue;
			const passages = splitPassages(page);
			if (!passages.length) continue;
			current.add(key);
			if (!stored.has(key)) missing.set(key, passages);
		}
	if (scope === "complete") store.retain(current);
	if (missing.size) await embedPages(store, model, missing);
}
