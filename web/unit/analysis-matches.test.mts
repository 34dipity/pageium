import assert from "node:assert/strict";
import { test } from "node:test";

test("maps every spelling to its printed span including line breaks and compatibility characters", async () => {
	const api = await import("../src/analysis/matches.mts").catch(() => null);
	assert(api);
	const line = "炭坑の炭\n鉱　炭鉱。は\u3099𠮷・㍍";
	function spans(
		q: string,
		mode: "verbatim" | "normalized" | "variants" = "variants",
	) {
		if (!api) throw new Error();
		return Array.from(
			api.matches(line, api.phrase(q, mode)),
			({ start, end }) => line.slice(start, end),
		);
	}
	assert.deepEqual(spans("炭鉱"), ["炭坑", "炭\n鉱", "炭鉱"]);
	assert.deepEqual(spans("炭鉱", "normalized"), ["炭\n鉱", "炭鉱"]);
	assert.deepEqual(spans("炭鉱", "verbatim"), ["炭鉱"]);
	assert.deepEqual(spans("ば𠮷"), ["は\u3099𠮷"]);
	assert.deepEqual(spans("メートル"), ["㍍"]);
	assert.deepEqual(spans("は", "verbatim"), []);
	assert.throws(() => api.phrase("\t", "variants"));
});

test("counts matches and filters nearby phrases without crossing page boundaries", async () => {
	const api = await import("../src/analysis/concordance.mts").catch(() => null);
	assert(api);
	const pages = ["炭坑の島。炭\n鉱", "炭鉱地区", "島の炭鉱 除く", "島"].map(
		(text, i) => ({ book: "a", page: i + 1, url: "url", text }),
	);
	const options = { query: "炭鉱", mode: "variants" as const };
	const all = api.concordance(pages, options, 1, 1);
	assert.equal(all.total, 4);
	assert.equal(all.pages, 3);
	assert.equal(all.next, 2);
	assert.equal(all.hits[0]?.match, "炭\n鉱");
	assert.equal(all.hits[0]?.start, 5);
	const near = api.concordance(
		pages,
		{ ...options, near: "島", distance: 1, exclude: "除く" },
		0,
		10,
	);
	assert.equal(near.total, 2);
	assert.equal(near.hits[0]?.match, "炭坑");
	assert.equal(near.hits[0]?.after, "の島。炭\n鉱");
	assert.equal(near.next, null);
});

test("keeps reader quotation semantics distinct from literal text", async () => {
	const { matches, phrase } = await import("../src/analysis/matches.mts");
	const line = "炭坑 炭\n鉱 「炭鉱」";
	assert.deepEqual(
		[...matches(line, phrase("「炭鉱」", "variants"))],
		[
			{ start: 3, end: 6 },
			{ start: 8, end: 10 },
		],
	);
	assert.deepEqual(
		[...matches(line, phrase('"炭鉱"', "variants"))],
		[
			{ start: 3, end: 6 },
			{ start: 8, end: 10 },
		],
	);
	assert.deepEqual(
		[...matches(line, phrase("「炭鉱」", "verbatim"))],
		[{ start: 7, end: 11 }],
	);
	assert.deepEqual(
		[...matches("1a1.1", phrase('"1.1"', "variants"))],
		[{ start: 2, end: 5 }],
	);
});
