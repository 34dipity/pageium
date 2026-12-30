import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
	readingKey,
	spanDigest,
	tagDigest,
	wordRules,
} from "./word-identity.mts";
import { maxSpanBytes, unpackWords } from "./word-spans.mts";
import { maxTagBytes, parseTags } from "./word-tags.mts";

function open(db: DatabaseSync) {
	db.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; BEGIN");
	const row = db
		.prepare(
			"SELECT tags,digest FROM dictionary WHERE rules=? AND typeof(tags)='blob' AND length(tags)<=? AND length(digest)=64",
		)
		.get(wordRules, maxTagBytes);
	assert(row?.tags instanceof Uint8Array);
	const hash = tagDigest(row.tags);
	assert(row.digest === hash);
	const tags = parseTags(row.tags);
	const select = db.prepare(
		"SELECT spans,digest FROM words WHERE page=? AND typeof(spans)='blob' AND length(spans)<=? AND length(digest)=64",
	);
	return {
		close: () => db.close(),
		get(text: string) {
			try {
				const key = readingKey(text);
				const item = select.get(key, maxSpanBytes);
				if (
					item?.spans instanceof Uint8Array &&
					item.digest === spanDigest(key, hash, item.spans)
				) {
					return unpackWords(tags, text, item.spans);
				}
			} catch {
				return undefined;
			}
			return undefined;
		},
	};
}

export function openWords(path: string | undefined) {
	if (!path) return undefined;
	let db: DatabaseSync | undefined;
	try {
		db = new DatabaseSync(resolve(path), { readOnly: true, timeout: 200 });
		return open(db);
	} catch {
		db?.close();
		return undefined;
	}
}
