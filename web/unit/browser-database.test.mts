import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import * as fixtures from "../tests/fixtures.ts";

test("opens preparing browser fixtures read-only with a bounded wait for writers", () => {
	assert.equal(typeof fixtures.preparedDatabase, "function");
	const dir = mkdtempSync(join(tmpdir(), "pageium-state-"));
	try {
		const path = join(dir, "book-text.sqlite3");
		const writer = new DatabaseSync(path);
		try {
			writer.exec(
				"CREATE TABLE books(id TEXT); INSERT INTO books VALUES ('Scan')",
			);
			const reader = fixtures.preparedDatabase(path);
			try {
				assert.equal(reader.prepare("SELECT id FROM books").get()?.id, "Scan");
				assert.equal(
					reader.prepare("PRAGMA busy_timeout").get()?.timeout,
					3000,
				);
				assert.throws(
					() => reader.exec("INSERT INTO books VALUES ('Change')"),
					/readonly/iu,
				);
			} finally {
				reader.close();
			}
		} finally {
			writer.close();
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
