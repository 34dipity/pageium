import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("cites spaces in the selected reading without borrowing a line length", async () => {
	const book = "d".repeat(64);
	const full = "雪".repeat(18).concat("\n");
	const first = `${full.repeat(12)}人は、 町を歩いた`;
	const last = `海。  明日も、　晴れ\n${full.repeat(12)}`;
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "Snow", folder: "" }],
		text: async () => ({
			pages: [first, "", last, "家、 庭"],
			originals: { 1: "", 2: first },
			citations: [30, 31, 32, 33],
		}),
	};
	async function run(args: object) {
		const r = await execute(
			"line_gap_candidates",
			args,
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const current = await run({});
	assert.equal(current.total, 2);
	assert.equal(current.minShortfall, 4);
	const [hit, end] = current.items;
	assert.equal(hit.page, 1);
	assert.equal(hit.match, first.slice(hit.start, hit.end));
	assert.equal(hit.source, "current");
	assert.equal(end.spaces.length, 2);
	assert.equal(end.record, "https://host/pages/32");
	const [saved, fallback] = (await run({ source: "original" })).items;
	assert.equal(saved.page, 2);
	assert.equal(saved.source, "original");
	assert.deepEqual(fallback, end);
	assert.equal((await run({ source: "original", through: 1 })).total, 0);
	assert.equal((await run({ minShortfall: 14 })).total, 0);
});
