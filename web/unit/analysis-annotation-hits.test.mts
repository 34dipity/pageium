import assert from "node:assert/strict";
import { test } from "node:test";

test("traces every occurrence of a printed annotation in page order", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "annotation_hits";
	assert(definitions.find((t) => t.name === name)?.annotations.readOnlyHint);
	const book = "a".repeat(64),
		text = "𠮷 銅（Ｃｕ）、鉄(Fe)と銅(Cu)";
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "one", folder: "" }],
		text: async () => ({ pages: [text, "鋼(Cu)"], citations: [54, 55] }),
	};
	const r = await execute(
		name,
		{ annotation: "Cu", take: 1 },
		source,
		new AbortController().signal,
	);
	assert(r.ok);
	const { items, total, pages, next } = JSON.parse(r.text);
	assert.deepEqual([total, pages, next], [3, 2, 1]);
	const hit = items[0];
	assert.equal(hit.match, "銅（Ｃｕ）");
	assert.equal(hit.annotation, "Cu");
	assert.equal(hit.start, text.indexOf("銅"));
	assert.equal(hit.record, "https://host/pages/54");
	assert.equal(text.slice(hit.noteStart, hit.end - 1), "Ｃｕ");
});
