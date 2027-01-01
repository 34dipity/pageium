import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("apply exact group keys before counting suggestions", async () => {
	const id = "a".repeat(64);
	const group = { left: "海", input: "0", right: "家", output: "の" };
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "Book", folder: "" }],
		text: async () => ({
			originals: { 1: "山0家。海0家。海1家。", 2: "海0家。" },
			pages: [
				"山の家。海の家。海と家。",
				"海が家。",
				`${"山0家".repeat(50001)}海0家。海1家`,
			],
		}),
	};
	const find = (args: object) =>
		execute(
			"revision_candidates",
			{ width: 1, minPages: 1, target: "unreviewed", ...args },
			source,
			new AbortController().signal,
		);
	const all = await find({});
	assert(!all.ok);
	assert.match(all.text, /analysis limit/u);
	const result = await find({ group });
	assert(result.ok, result.text);
	const data = JSON.parse(result.text);
	assert.deepEqual([data.total, data.indexed, data.targets], [1, 4, 1]);
	assert.deepEqual(
		[data.items[0].competing, data.items[0].output, data.items[0].target.start],
		[1, "の", 150004],
	);
	for (const query of [
		{ imported: "1" },
		{ replacement: "と" },
		{ imported: "0", replacement: "が" },
	]) {
		const r = await find(query);
		assert(r.ok, r.text);
		assert.equal(JSON.parse(r.text).total, 1);
	}
	assert(!(await find({ replacement: "の" })).ok);
});
