import assert from "node:assert/strict";
import { test } from "node:test";

test("reads exact word spans and ignores missing or damaged entries and tables", async () => {
	const api = await import("../src/analysis/open-words.mts").catch(() => null);
	assert(api);
	const { mkdtempSync, rmSync, existsSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const { DatabaseSync } = await import("node:sqlite");
	const { prepareWords } = await import("../src/analysis/prepare-words.mts");
	const { saveWords } = await import("../src/analysis/save-words.mts");
	const dir = mkdtempSync(join(tmpdir(), "pageium-words-"));
	const path = join(dir, "words.sqlite3");
	try {
		const text = "海を渡った。";
		assert.equal(api.openWords(path), undefined);
		assert(!existsSync(path));
		saveWords(path, prepareWords([{ text, page: 1, book: "b", url: "u" }]));
		const read = () => {
			const x = api.openWords(path);
			assert(x);
			try {
				assert.equal(x.get(` ${text}`), undefined);
				return x.get(text);
			} finally {
				x.close();
			}
		};
		assert.equal(read()?.[2]?.lemma, "渡る");
		const db = new DatabaseSync(path);
		try {
			db.exec("UPDATE words SET spans=zeroblob(length(spans))");
			assert.equal(read(), undefined);
			db.exec("UPDATE dictionary SET tags=zeroblob(length(tags))");
			assert.equal(api.openWords(path), undefined);
		} finally {
			db.close();
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
