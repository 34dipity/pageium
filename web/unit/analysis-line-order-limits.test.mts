import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";
import { countLines } from "../src/analysis/line-pairs.mts";
import { AnalysisError } from "../src/analysis/problems.mts";

test("rejects oversized pages and dictionaries without returning a partial list", async () => {
	const book = "b".repeat(64),
		tool = "line_order_candidates";
	async function run(text: string) {
		const source = {
			base: "https://host/",
			books: async () => [{ id: book, title: "A", folder: "" }],
			text: async () => ({ pages: [text] }),
		};
		return execute(tool, {}, source, new AbortController().signal);
	}
	for (const s of ["\n".repeat(8192), "x".repeat(1_000_000)]) {
		const a = await run(s);
		assert(a.ok, a.text);
		assert.equal(JSON.parse(a.text).total, 0);
		assert.deepEqual(await run(`${s}y`), {
			ok: false,
			text: "The selection exceeds the analysis limit. Choose fewer books.",
		});
	}
	class NearlyFull extends Map<string, number> {
		override get size() {
			return 999_999 + super.size;
		}
	}
	const counts = new NearlyFull();
	assert.equal(countLines("風", counts).length, 1);
	assert.throws(() => countLines("水", counts), AnalysisError);
});
