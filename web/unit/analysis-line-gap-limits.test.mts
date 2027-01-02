import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("checks page limits even after filling the first result window", async () => {
	const book = "c".repeat(64);
	const full = "雪".repeat(16).concat("\n");
	const first = full.repeat(12).concat("島。 花");
	async function run(extra: string) {
		const source = {
			base: "https://host/",
			books: async () => [{ id: book, title: "Snow", folder: "" }],
			text: async () => ({ pages: [first, extra] }),
		};
		return execute(
			"line_gap_candidates",
			{ take: 1 },
			source,
			new AbortController().signal,
		);
	}
	for (const s of ["\n".repeat(8192), "木".repeat(1_000_000)]) {
		const r = await run(s);
		assert(r.ok, r.text);
		assert.equal(JSON.parse(r.text).total, 1);
		const blocked = await run(s.concat("木"));
		assert.deepEqual(blocked, {
			ok: false,
			text: "The selection exceeds the analysis limit. Choose fewer books.",
		});
	}
	const huge = full.repeat(12).concat("林、", " ".repeat(20000), "鳥");
	const r = await execute(
		"line_gap_candidates",
		{},
		{
			base: "https://host/",
			books: async () => [{ id: book, title: "Snow", folder: "" }],
			text: async () => ({ pages: [huge] }),
		},
		new AbortController().signal,
	);
	assert(r.ok, r.text);
	const [hit] = JSON.parse(r.text).items;
	assert.equal(hit.match, null);
	assert.equal(hit.spaces[0].end - hit.spaces[0].start, 20000);
	assert.equal(hit.end, huge.length);
});
