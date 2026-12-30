import assert from "node:assert/strict";
import { test } from "node:test";

test("reads only matching page embeddings and skips inference without eligible text", async () => {
	const api = await import("../src/analysis/inference.mts").catch(() => null);
	assert(api);
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const { mkdtempSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const index = join(mkdtempSync(join(tmpdir(), "pageium-vectors-")), "index");
	const db = new EmbeddedPages(index, false);
	const v = new Float32Array(384);
	v[2] = 1;
	db.add(pageKey("海"), v);
	db.close();
	const p = { book: "b", page: 1, url: "u", text: "川" };
	let calls = 0;
	const run = (text: string) =>
		api.infer(
			[{ ...p, text }],
			"海",
			0,
			1,
			{ index, model: "model" },
			async () => {
				calls++;
				return v;
			},
		);
	const stale = await run("川");
	assert.deepEqual([calls, stale.total, stale.analysis.unindexed], [0, 0, 1]);
	const current = await run("海");
	assert.deepEqual([calls, current.total, current.analysis.indexed], [1, 1, 1]);
	await assert.rejects(api.infer([p], "海", 0, 1, {}), /settings/);
});
