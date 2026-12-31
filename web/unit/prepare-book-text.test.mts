import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

test("prepares text when the server already runs at a lower priority", () => {
	const pdf = openSync(
		new URL("../tests/copy-restricted.pdf", import.meta.url),
		"r",
	);
	try {
		const worker = fileURLToPath(
			new URL("../src/prepare-book-text.mts", import.meta.url),
		);
		const child = spawnSync("nice", ["-n", "14", process.execPath, worker], {
			stdio: [pdf, "pipe", "pipe"],
		});
		assert.ifError(child.error);
		assert.equal(child.status, 0, child.stderr.toString());
		const { pages } = JSON.parse(gunzipSync(child.stdout).toString());
		assert.equal(pages.length, 3);
		assert.match(pages[0], /日本/u);
	} finally {
		closeSync(pdf);
	}
});
