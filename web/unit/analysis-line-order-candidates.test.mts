import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("locates interleaved passages with separate evidence and source offsets", async () => {
	const heads = Array.from("甲乙丙丁戊己庚辛壬癸子丑");
	const lines = heads.map(
		(h, i) => `${h}一二三四五六七八${String.fromCharCode(i + 97)}`,
	);
	const passage = lines.join("\r\n");
	const proof = lines
		.map((s, i) => `${s.at(-1)}${heads[(i + 2) % 12]}`.repeat(2))
		.join("\n");
	const book = "a".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "A", folder: "" }],
		text: async () => ({
			pages: ["", proof, `𠮷\n${passage}`],
			originals: { 1: passage, 3: "" },
		}),
	};
	async function run(args: object) {
		const r = await execute(
			"line_order_candidates",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const result = await run({});
	const [hit] = result.items;
	assert.equal(result.total, 1);
	assert.equal(hit.page, 3);
	assert.equal(hit.start, 3);
	assert.equal(hit.end, 3 + passage.length);
	assert.equal(hit.score, 31.699);
	assert.equal(hit.match, passage);
	assert.equal(hit.source, "current");
	assert.equal(hit.examples.length, 2);
	assert.equal((await run({ through: 2 })).total, 0);
	assert.equal((await run({ minLength: 11 })).total, 0);
	assert.equal((await run({ minScore: 32 })).total, 0);
	const earlier = await run({ source: "original" });
	assert.equal(earlier.total, 1);
	assert.equal(earlier.items[0].page, 1);
	assert.equal(earlier.items[0].source, "original");
});
