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
