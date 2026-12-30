import { closeSync, openSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { PreparedWords } from "./prepare-words.mts";
import { spanDigest, tagDigest, wordRules } from "./word-identity.mts";

export function saveWords(destination: string, prepared: PreparedWords) {
	const path = resolve(destination);
	closeSync(openSync(path, "wx", 0o600));
	const db = new DatabaseSync(path);
	try {
		db.exec(`BEGIN IMMEDIATE;
CREATE TABLE dictionary(rules TEXT PRIMARY KEY,tags BLOB NOT NULL,digest TEXT NOT NULL);
CREATE TABLE words(page TEXT PRIMARY KEY,spans BLOB NOT NULL,digest TEXT NOT NULL);`);
		const digest = tagDigest(prepared.tags);
		db.prepare("INSERT INTO dictionary VALUES(?,?,?)").run(
			wordRules,
			prepared.tags,
			digest,
		);
		const add = db.prepare("INSERT INTO words VALUES(?,?,?)");
		for (const [key, spans] of prepared.rows) {
			add.run(key, spans, spanDigest(key, digest, spans));
		}
		db.exec("COMMIT");
	} finally {
		db.close();
	}
}
