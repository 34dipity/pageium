import assert from "node:assert/strict";
import { test } from "node:test";
import { semantic } from "../src/analysis/semantic.mts";
import { lookup } from "../src/analysis/vectors.mts";
import { fold } from "../src/page-text.mts";

test("cites the first occurrence in the chosen passage in source coordinates", () => {
	const vector = new Float32Array(384);
	vector[0] = 1;
	const search = (needle: string, printed: string) => {
		const prefix = `　🚤 ${needle}${"草".repeat(405)}\t🌿`;
		const text = `${prefix}${printed}島${needle}`;
		const vectors = new Float32Array(768);
		vectors[1] = 1;
		vectors[384] = 1;
		const { indexed } = lookup([{ text, page: 1, book: "b", url: "u" }], {
			get: () => vectors,
		});
		const result = semantic(
			indexed,
			"島",
			vector,
			0,
			1,
			"nearest",
			fold(needle),
		);
		const hit = result.hits[0];
		assert(hit?.focus);
		const { start, end, match } = hit.focus;
		assert.deepEqual(
			[start, end],
			[prefix.length, prefix.length + printed.length],
		);
		assert(start >= hit.context.start && end <= hit.context.end);
		assert.equal(match, printed.length > 512 ? null : printed);
		assert.equal(text.slice(start, end), printed);
	};
	search("a ガ港", "Ａ\r\n\u200bｶﾞ　港");
	search("成", "㍻");
	search("が", "か\u3099");
	search("𠮷田", "𠮷\ufeff田");
	search("a👨", "Ａ👨\u200d👧");
	search("海月", `海${" ".repeat(511)}月`);
});
