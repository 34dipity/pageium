import assert from "node:assert/strict";
import { test } from "node:test";

test("distinguishes reported issues from reviewed readings and shared passages", async () => {
	const api = await import("../src/analysis/review.mts").catch(() => null);
	assert(api);
	const id = "3".repeat(64);
	const source = {
		base: "https://h/",
		books: async () => [{ id, title: "t", folder: "" }],
		text: async () => ({
			pages: ["森の中。", "森の中。", "遠い。。"],
			originals: { "2": "森の仲。" },
		}),
	};
	const s = new AbortController().signal;
	const check = await api.issues.run({ kind: "doubled" }, source, s);
	assert.equal(check.total, 1);
	assert.equal(check.items[0]?.match, "。。");
	await assert.rejects(api.issues.run({ kind: "unknown" }, source, s));
	const changed = await api.changes.run({}, source, s);
	assert.equal(changed.total, 1);
	assert.equal(changed.items[0]?.page, 2);
	assert.equal(changed.items[0]?.original, "仲。");
	const repeated = await api.repeated.run({ length: 4 }, source, s);
	assert.equal(repeated.items[0]?.pages, 2);
});
