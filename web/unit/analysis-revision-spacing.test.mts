import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("separate spacing edits while retaining competing readings from other pages", async () => {
	const id = "a".repeat(64);
	const data = [
		["日本海岸", "日本 海岸"],
		["日本海岸", "日本の海岸"],
		["朝日　夕日", "朝日夕日"],
		["竹島 湖畔", "竹島　湖畔"],
		["沖縄0諸島", "沖縄 諸島"],
	] as const;
	const targets = Array.from(new Set(data.map(([s]) => s))).join("。");
	const source = {
		base: "https://host/",
		books: async () => [{ id, folder: "", title: "A" }],
		text: async () => ({
			pages: [...data.map(([, s]) => s), targets],
			originals: Object.fromEntries(data.map(([s], i) => [i + 1, s])),
		}),
	};
	async function run(spacing?: string) {
		const r = await execute(
			"revision_candidates",
			{ minPages: 1, target: "unreviewed", ...(spacing ? { spacing } : {}) },
			source,
			new AbortController().signal,
		);
		assert(r.ok, r.text);
		return JSON.parse(r.text);
	}
	const spaced = await run("only"),
		words = await run("exclude");
	assert.deepEqual([spaced.total, words.total], [3, 2]);
	assert.deepEqual(
		spaced.items.map((r: { output: string }) => r.output),
		[" ", "", "　"],
	);
	assert.deepEqual(
		words.items.map((r: { output: string }) => r.output),
		["の", " "],
	);
	for (const { items, indexed, targets } of [spaced, words]) {
		assert.equal(items[0].competing, 1);
		assert.equal(indexed, 5);
		assert.equal(targets, 1);
	}
	assert.deepEqual(await run(), await run("all"));
	assert.equal((await run()).total, 5);
});
