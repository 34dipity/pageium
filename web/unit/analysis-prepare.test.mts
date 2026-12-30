import assert from "node:assert/strict";
import { test } from "node:test";

test("rejects missing preparation settings without disclosing local arguments", async () => {
	const { spawnSync } = await import("node:child_process");
	const { fileURLToPath } = await import("node:url");
	const file = fileURLToPath(
		new URL("../src/analysis/prepare.mts", import.meta.url),
	);
	for (const args of [
		[],
		["https://private.invalid", "private.sqlite3"],
		["private", "output", "old", "extra"],
	]) {
		const r = spawnSync(process.execPath, [file, ...args], {
			timeout: 10000,
			env: { ...process.env, PAGEIUM_ANALYSIS_MODEL: "" },
			encoding: "utf8",
		});
		assert.equal(r.status, 2);
		assert.equal(r.stdout, "");
		assert.match(r.stderr, /PAGEIUM_ANALYSIS_MODEL/);
		assert(!r.stderr.includes("private"));
	}
});

test("rejects an existing index before contacting the library", async () => {
	const { spawnSync } = await import("node:child_process");
	const { fileURLToPath } = await import("node:url");
	const file = fileURLToPath(
		new URL("../src/analysis/prepare.mts", import.meta.url),
	);
	const r = spawnSync(process.execPath, [file, "http://127.0.0.1:1", file], {
		env: { ...process.env, PAGEIUM_ANALYSIS_MODEL: "private" },
		encoding: "utf8",
		timeout: 10000,
	});
	assert.equal(r.status, 1);
	assert.match(r.stderr, /destination already exists/);
	assert(!r.stderr.includes(file));
	assert(!r.stderr.includes("private"));
});
