import assert from "node:assert/strict";
import { test } from "node:test";

test("ranks plausible passages and cites current text without exposing embeddings", async () => {
	const api = await import("../src/analysis/semantic.mts").catch(() => null);
	assert(api);
	const { lookup } = await import("../src/analysis/vectors.mts");
	const question = new Float32Array(384);
	question[0] = 1;
	const unrelated = new Float32Array(384);
	unrelated[1] = 1;
	const pages = ["山", "海\n を渡った。", "雪"].map((text, i) => ({
		text,
		url: "u",
		book: "b",
		page: i + 1,
		original: "private",
	}));
	const vectors = [unrelated, question, question];
	const { indexed } = lookup(pages, { get: () => vectors.shift() ?? null });
	const r = api.semantic(indexed, "海", question, 0, 1);
	assert.deepEqual([r.total, r.next, r.hits[0]?.context.page], [2, 1, 2]);
	assert.equal(r.hits[0]?.context.match, pages[1]?.text);
	assert.equal(r.hits[0]?.similarity, 1);
	assert(!/private|vectors/.test(JSON.stringify(r)));
	assert.throws(() => api.semantic(indexed, "海", question.slice(2), 1, 1));
});
