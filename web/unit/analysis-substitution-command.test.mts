import assert from "node:assert/strict";
import test from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";

test("validates substitution calls before opening books and cites both formats", async () => {
	const book = "a".repeat(64),
		other = "b".repeat(64);
	const tool = "substitution_candidates";
	const schema = definitions.find((t) => t.name === tool)?.inputSchema;
	assert(schema);
	assert.deepEqual(schema.required, []);
	let opened = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			opened++;
			return [book, other].map((id) => ({ id, title: "Title", folder: "" }));
		},
		text: async (id: string) => ({
			pages: ["山に登る", "海に行く", "花に水", "花に水", "花(1)水。"],
			originals: { 1: "山(1)登る", 2: "海(1)行く" },
			...(id === other ? { citations: [6, 7, 8, 9, 10] } : {}),
		}),
	};
	const call = (patch: object) => ({
		tool,
		arguments: { target: "unreviewed", evidence: "same_book", ...patch },
	});
	const signal = new AbortController().signal;
	const run = (patch: object) =>
		execute(
			"analyze_batch",
			{ calls: [call({}), call(patch)] },
			source,
			signal,
		);
	for (const patch of [
		{ imported: "abcd" },
		{ imported: "(1）" },
		{ imported: "" },
		{ replacement: "二" },
		{ replacement: "にか" },
		{ replacement: 4 },
		{ maxPairPages: -1 },
		{ maxPairPages: 0.1 },
		{ minPages: 0 },
		{ minPages: "2" },
		{ evidence: "all" },
		{ target: "both" },
		{ width: 1 },
		{ from: 4, through: 2 },
	])
		assert.deepEqual(await run(patch), {
			ok: false,
			text: "Check the tool arguments.",
		});
	assert.equal(opened, 0);
	const ok = await run({
		books: [other],
		imported: "(1)",
		replacement: "に",
		maxPairPages: 0,
	});
	assert(ok.ok, ok.text);
	const data = JSON.parse(ok.text);
	const [{ result: pair }, { result: single }] = data.results;
	assert.equal(pair.total, 2);
	assert.equal(single.total, 1);
	assert.deepEqual(pair.items[1], single.items[0]);
	const [plain, linked] = pair.items;
	for (const row of [plain, linked]) {
		const { target, sample, phrase } = row;
		assert.deepEqual([target.start, target.end, target.match], [1, 4, "(1)"]);
		assert.deepEqual(
			[sample.original.match, sample.current.match],
			["(1)", "に"],
		);
		assert.deepEqual([phrase.page, phrase.match], [3, "花に水"]);
		assert.equal(target.book, phrase.book);
		assert.equal(sample.book, phrase.book);
		assert.equal(target.book, row === plain ? book : other);
	}
	assert.equal(plain.target.record, undefined);
	assert.equal(linked.target.record, "https://host/pages/10");
	assert.equal(linked.sample.record, "https://host/pages/6");
	assert.equal(linked.phrase.record, "https://host/pages/8");
});
