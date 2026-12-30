import assert from "node:assert/strict";
import { test } from "node:test";

test("builds a private index without overwriting an earlier file", async () => {
	const api = await import("../src/analysis/save-index.mts").catch(() => null);
	assert(api);
	const { mkdtempSync, rmSync, statSync, readFileSync } = await import(
		"node:fs"
	);
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const dir = mkdtempSync(join(tmpdir(), "pageium-index-"));
	try {
		const name = join(dir, "original");
		const copy = join(dir, "copy");
		const pages = [{ book: "b", page: 1, url: "u", text: "川の上流をたどる" }];
		const vector = new Float32Array(384);
		vector[5] = 1;
		const make = () =>
			api.saveIndex(name, undefined, pages, async () => vector);
		assert.equal((await make()).embedded, 1);
		if (process.platform !== "win32")
			assert.equal(statSync(name).mode & 0o777, 0o600);
		const bytes = readFileSync(name);
		assert(!bytes.includes("川の上流"));
		await assert.rejects(make(), { code: "EEXIST" });
		const saved = await api.saveIndex(copy, name, pages, async () =>
			assert.fail(),
		);
		assert.equal(saved.reused, 1);
		assert.deepEqual(readFileSync(name), bytes);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
