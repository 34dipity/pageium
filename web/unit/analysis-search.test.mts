import assert from "node:assert/strict";
import { test } from "node:test";

test("searches a fresh scope with variants and proximity or ranks by evidence", async () => {
	const api = await import("../src/analysis/search.mts").catch(() => null);
	assert(api);
	const id = "d".repeat(64);
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "本", folder: "" }],
		text: async () => ({ pages: ["森と炭坑", "炭鉱と森", "炭鉱と井戸"] }),
	};
	const s = new AbortController().signal;
	const input = { query: "炭鉱", books: [id] };
	const hit = await api.find.run(
		{ ...input, near: "森", mode: "variants" },
		source,
		s,
	);
	assert.equal(hit.total, 2);
	assert.equal(hit.hits[0]?.match, "炭坑");
	assert.equal((await api.find.run(input, source, s)).total, 2);
	assert.equal((await api.forms.run(input, source, s)).total, 2);
	const ranked = await api.rankPages.run(
		{ query: "井戸", width: 2 },
		source,
		s,
	);
	assert.equal(ranked.hits[0]?.page, 3);
	const related = await api.similarPages.run(
		{ book: id, page: 2, width: 2, min: 1 },
		source,
		s,
	);
	assert.equal(related.hits[0]?.page, 3);
	await assert.rejects(
		api.find.run({ ...input, distance: 4 }, source, s),
		api.InputError,
	);
});
