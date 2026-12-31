import assert from "node:assert/strict";
import { test } from "node:test";

test("returns every exact name mention with component offsets and a current citation", async () => {
	const api = await import("../src/analysis/name-search.mts").catch(() => null);
	assert(api);
	const a = {
		book: "a",
		page: 1,
		url: "a1",
		text: "📚山田　太郎が東京都で山田太郎に会う。",
		original: "山田",
	};
	const pages = [
		a,
		{
			...a,
			page: 2,
			url: "a2",
			text: "山田太郎。山田\n太郎。東京大学。か\u3099",
		},
		{ ...a, book: "b", url: "b1", text: "山田 太郎。" },
	];
	const pick = { mode: "joined" as const, take: 2, skip: 0 };
	const rows = api.candidates(pages, { ...pick, min: 2 });
	assert.deepEqual(
		rows.items.map((r) => [r.term, r.count, r.pages, r.books]),
		[["山田太郎", 4, 3, 2]],
	);
	const mentions = api.mentions(pages, { ...pick, query: "山田 太郎" });
	assert.equal(mentions.next, 2);
	assert.equal(mentions.total, 4);
	assert.deepEqual(
		mentions.items.map((m) => m.match),
		["山田　太郎", "山田太郎"],
	);
	const rest = api.mentions(pages, { ...pick, skip: 2, query: "山田太郎" });
	assert.deepEqual(
		rest.items.map((m) => m.url),
		["a2", "b1"],
	);
	for (const x of mentions.items) {
		assert.equal(a.text.slice(x.start, x.end), x.match);
		for (const p of x.parts)
			assert.equal(a.text.slice(p.start, p.end), p.surface);
	}
	assert.equal(
		api.mentions([a], { ...pick, query: "山田太郎", kind: "place" }).total,
		0,
	);
});

test("reports when removing a space changes the name classification", async () => {
	const { mentions } = await import("../src/analysis/name-search.mts");
	const page = { book: "a", url: "u", text: "山田 太郎。山田太郎。", page: 1 };
	const { items } = mentions([page], {
		mode: "joined",
		query: "山田太郎",
		skip: 0,
		take: 4,
	});
	assert.deepEqual(
		items.map((x) => Reflect.get(x, "basis")),
		["joinedSpelling", "page"],
	);
	assert.equal(items[0]?.parts[1]?.subtype2, "地域");
	assert.equal(items[1]?.parts[1]?.subtype3, "名");
	assert.equal(items[0]?.match, "山田 太郎");
});

test("counts every interpretation based on the joined spelling even when the first example was clear", async () => {
	const { candidates, mentions } = await import(
		"../src/analysis/name-search.mts"
	);
	const page = { book: "a", page: 1, url: "u", text: "山田太郎。" };
	const pages = [
		page,
		{ ...page, page: 2, text: "山田 太郎。" },
		{ ...page, page: 3, text: "山田 太郎。" },
	];
	const a = {
		mode: "joined" as const,
		query: "山田太郎",
		min: 1,
		skip: 0,
		take: 8,
	};
	const r = candidates(pages, a).items[0];
	assert(r);
	assert.equal(r.count, 3);
	assert.equal(r.sample.basis, "page");
	assert.equal(r.reclassified, 2);
	const hits = mentions(pages, a);
	assert.equal(
		hits.items.filter((x) => x.basis === "joinedSpelling").length,
		r.reclassified,
	);
});
