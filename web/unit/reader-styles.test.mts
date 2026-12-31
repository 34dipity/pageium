import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("puts shared reader styles before more specific rules", () => {
	const result = spawnSync(
		"biome",
		[
			"lint",
			"--only=style/noDescendingSpecificity",
			"--error-on-warnings",
			"web/src/book-navigation.css",
		],
		{ cwd: new URL("../../", import.meta.url), encoding: "utf8" },
	);
	assert.ifError(result.error);
	assert.equal(result.status, 0, result.stderr);
});
