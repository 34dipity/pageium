import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("keeps locked minimatch copies outside the affected 11.x range", () => {
	const path = new URL("../package-lock.json", import.meta.url);
	const packages: Record<string, { name?: string; version: string }> =
		JSON.parse(readFileSync(path, "utf8")).packages;
	for (const [key, entry] of Object.entries(packages)) {
		if (entry.name !== "minimatch" && !key.endsWith("node_modules/minimatch"))
			continue;
		const [major, minor, patch = 0] = entry.version.split(".").map(Number);
		if (major === 11 && minor === 0)
			assert.ok(patch >= 25, `${key} resolves to ${entry.version}`);
	}
});
