import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { prepareWords } from "../src/analysis/prepare-words.mts";
import { saveWords } from "../src/analysis/save-words.mts";
import { readingKey } from "../src/analysis/word-identity.mts";

test("rebuilds the field table from visible readings and checks each word entry", () => {
	const path = join(
		mkdtempSync(join(tmpdir(), "pageium-rebuild-")),
		"words.sqlite3",
	);
	const page = (text: string, i: number) => ({
		text,
		book: "b",
		page: i + 1,
		url: "u",
		original: "former",
	});
	const first = ["白い飛行機。", "走った。", "𠮷と森。", "東の海。"].map(page);
	const current = [
		"𠮷と森。",
		" 東の海。",
		"走った。",
		"走った。",
		"　\n",
		"か\u3099",
	].map(page);
	try {
		saveWords(path, prepareWords(first));
		const fresh = prepareWords(current);
		const compare = (expected: number) => {
			const before = readFileSync(path);
			const prepared = prepareWords(current, path);
			assert.equal(prepared.reused, expected);
			assert.equal(prepared.rows.size, 4);
			assert.deepEqual(Array.from(prepared.rows), Array.from(fresh.rows));
			assert.deepEqual(prepared.tags, fresh.tags);
			assert.equal(prepared.tokens, fresh.tokens);
			assert.deepEqual(readFileSync(path), before);
		};
		compare(2);
		const edit = (sql: string, ...values: string[]) => {
			const db = new DatabaseSync(path);
			try {
				db.prepare(sql).run(...values);
			} finally {
				db.close();
			}
		};
		edit(
			"UPDATE words SET spans=zeroblob(length(spans)) WHERE page=?",
			readingKey("走った。"),
		);
		compare(1);
		edit("UPDATE dictionary SET rules='other'");
		compare(0);
		const absent = join(dirname(path), "absent");
		assert.deepEqual(prepareWords(current, absent), fresh);
		assert(!existsSync(absent));
		assert.equal(prepareWords([], path).rows.size, 0);
	} finally {
		rmSync(dirname(path), { recursive: true, force: true });
	}
});
