import assert from "node:assert/strict";
import { test } from "node:test";
import { qualityHits } from "../src/analysis/quality-hits.mts";

test("locates lookalikes on the source line before pagination", () => {
	const pages = [
		"\t二　アカ。㍍ア口マ。\r\n　八アカ",
		"𠮷。\u2028二\tアイ。\rア八\nワー。\u2029　\t八　セキ",
		"二アカ",
	].map((text, i) => ({ book: "a", page: i + 1, text, url: "p" }));
	const run = (
		position: "all" | "spacedStart" | "unspacedStart" | "inline",
		skip = 0,
		take = 20,
	) => qualityHits(pages, "lookalike", skip, take, "all", position);
	const all = qualityHits(pages, "lookalike", 0, 20);
	assert.deepEqual(run("all"), all);
	assert.equal(all.total, 7);
	const [a, b, c, d, e, f, g] = all.items;
	const first = run("spacedStart", 1, 1);
	assert.equal(first.total, 3);
	assert.deepEqual(first.items, [d]);
	assert.deepEqual(first.byPosition, {
		spacedStart: 3,
		unspacedStart: 2,
		inline: 2,
	});
	assert.deepEqual([first.total, first.pages, first.next], [3, 2, 2]);
	assert.deepEqual(run("spacedStart").items, [a, d, f]);
	assert.deepEqual(run("unspacedStart").items, [c, g]);
	assert.deepEqual(run("inline").items, [b, e]);
	assert.equal(b?.start, pages[0]?.text.indexOf("口"));
	assert.equal(e?.start, pages[1]?.text.indexOf("八"));
});

test("counts positions within the requested layout and validates before access", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "a".repeat(64);
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			reads++;
			return [{ id, title: "Book", folder: "" }];
		},
		text: async () => ({
			pages: ["ア\n一 ア。ア八\nワー。", "二\tスキ。ア口マ。二アカ", "八スキ"],
			citations: [5, 6, 7],
		}),
	};
	const run = (fields: object) =>
		execute(
			"quality_hits",
			{ kind: "lookalike", ...fields },
			source,
			new AbortController().signal,
		);
	for (const fields of [
		{ position: "head" },
		{ position: 42 },
		{ position: null },
		{ position: "inline", kind: "empty" },
		{ position: "spacedStart", kind: "bracket" },
	]) {
		assert(!(await run(fields)).ok);
	}
	assert.equal(reads, 0);
	const read = async (fields: object) => {
		const r = await run(fields);
		assert(r.ok);
		return JSON.parse(r.text);
	};
	const all = await read({});
	assert.deepEqual(await read({ position: "all" }), all);
	assert.deepEqual(
		await read({ kind: "number", position: "all" }),
		await read({ kind: "number" }),
	);
	const joined = await read({ layout: "joined", position: "inline" });
	assert.deepEqual(joined.byLayout, { joined: 2, independent: 4 });
	assert.deepEqual(joined.byPosition, {
		spacedStart: 1,
		unspacedStart: 0,
		inline: 1,
	});
	assert.deepEqual(joined.items, [all.items[1]]);
	assert.equal(joined.items[0].match, "八");
	assert.equal(joined.items[0].record, "https://host/pages/5");
	const other = await read({
		layout: "independent",
		position: "inline",
		skip: 2,
	});
	assert.deepEqual(other.byLayout, joined.byLayout);
	assert.deepEqual(other.byPosition, {
		spacedStart: 1,
		unspacedStart: 1,
		inline: 2,
	});
	assert.deepEqual(
		[other.total, other.pages, other.next, other.items],
		[2, 1, null, []],
	);
});
