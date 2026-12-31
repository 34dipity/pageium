import assert from "node:assert/strict";
import { test } from "node:test";

test("creates a private word index without replacing existing files or copying book labels", async () => {
	const api = await import("../src/analysis/save-words.mts").catch(() => null);
	assert(api);
	const { mkdtempSync, statSync, readFileSync, rmSync } = await import(
		"node:fs"
	);
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const { DatabaseSync } = await import("node:sqlite");
	const { prepareWords } = await import("../src/analysis/prepare-words.mts");
	const { readingKey, wordRules } = await import(
		"../src/analysis/word-identity.mts"
	);
	const dir = mkdtempSync(join(tmpdir(), "pageium-words-"));
	const path = join(dir, "words.sqlite3");
	try {
		const text = "海を渡った。",
			page = { text, book: "hidden-book-id", url: "private-address", page: 1 };
		const data = prepareWords([page]);
		api.saveWords(path, data);
		const saved = readFileSync(path);
		assert(!(statSync(path).mode & 0o077));
		for (const value of [text, page.book, page.url])
			assert(!saved.includes(value));
		assert.throws(() => api.saveWords(path, data));
		assert.deepEqual(readFileSync(path), saved);
		const db = new DatabaseSync(path, { readOnly: true });
		try {
			assert.equal(
				db.prepare("SELECT rules FROM dictionary").get()?.rules,
				wordRules,
			);
			assert.equal(
				db.prepare("SELECT page FROM words").get()?.page,
				readingKey(text),
			);
		} finally {
			db.close();
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
