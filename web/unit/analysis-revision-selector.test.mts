import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("reject ambiguous or malformed group keys before reading books", async () => {
	const id = "b".repeat(64),
		other = "c".repeat(64);
	let calls = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			calls++;
			return [];
		},
		text: async () => null,
	};
	const group = { left: "海辺", right: "温泉", input: "0", output: "の" };
	for (const args of [
		{ group, view: "groups" },
		{ group, imported: "00" },
		{ group, replacement: "" },
		{ imported: 0 },
		{ imported: "\n" },
		{ imported: "\u200d" },
		{ imported: "\udc00" },
		{ imported: "𠮟".repeat(5) },
		{ replacement: null },
		{ replacement: "12345" },
		{ replacement: "\u2028" },
		{ replacement: "\u2029" },
		{ group, evidence: "same_book" },
		{ group: { ...group, book: id } },
		{ group: { ...group, book: id }, evidence: "same_book", books: [other] },
		{ group: { ...group, book: "b" }, evidence: "same_book" },
		{ group, width: 1 },
		{ group: { ...group, left: "海" } },
		{ group: { ...group, right: "泉海辺" } },
		{ group: { ...group, extra: 1 } },
		{ group: { ...group, left: "a海" } },
		{ group: { ...group, left: "竹".repeat(5) } },
		{ group: { ...group, input: "海".repeat(5) } },
		{ group: { ...group, output: "\u200b" } },
		{ group: { ...group, input: "\t" } },
		{ group: { ...group, input: "の" } },
		{ group: { ...group, right: 42 } },
		{ group: { left: group.left, input: "", output: "の" } },
		{ group: null },
		{ view: "summary" },
		{ spacing: "ignore" },
	]) {
		const r = await execute(
			"revision_candidates",
			args,
			source,
			new AbortController().signal,
		);
		assert(!r.ok, JSON.stringify(args));
		assert.match(r.text, /arguments/u);
	}
	assert.equal(calls, 0);
});
