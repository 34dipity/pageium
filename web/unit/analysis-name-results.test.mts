import assert from "node:assert/strict";
import { test } from "node:test";

test("paginates name interpretations and cites the exact printed span", async () => {
	const api = await import("../src/analysis/name-results.mts").catch(
		() => null,
	);
	assert(api);
	const page = {
		book: "a",
		page: 2,
		url: "u",
		text: "📚山田　太郎と森",
		original: "山田",
	};
	const a = {
		term: "山田太郎",
		kind: "person" as const,
		role: "full" as const,
		parts: [],
		start: 2,
		end: 7,
	};
	const { NameCounts } = await import("../src/analysis/name-counts.mts");
	const c = new NameCounts();
	c.add(page, a);
	c.add(page, a);
	const b = { ...a, term: "森", start: 8, end: 9 };
	c.add(page, b, a);
	const first = api.results(c, {
		mode: "joined",
		query: "山田　太郎",
		min: 2,
		take: 1,
		skip: 0,
	});
	assert.equal(first.total, 1);
	assert.equal(first.next, null);
	const r = first.items[0];
	assert(r);
	assert.deepEqual(
		[
			r.term,
			r.sample.match,
			r.sample.reviewed,
			r.sample.start,
			r.count,
			r.books,
			r.pages,
			r.interpretations,
		],
		["山田太郎", "山田　太郎", true, 2, 2, 1, 1, 1],
	);
	const pick = { mode: "joined" as const, skip: 0, take: 1, min: 1 };
	assert.equal(api.results(c, pick).next, 1);
	assert.equal(
		api.results(c, { ...pick, skip: 1 }).items[0]?.anchor?.match,
		"山田　太郎",
	);
	assert.equal(api.results(c, { ...pick, query: "山田\n太郎" }).total, 0);
});

test("can isolate spellings with several tags before filtering the requested role", async () => {
	const { NameCounts } = await import("../src/analysis/name-counts.mts");
	const { results } = await import("../src/analysis/name-results.mts");
	const c = new NameCounts();
	const p = { book: "a", url: "u", page: 1, text: "森と林" };
	const a = {
		term: "森",
		kind: "person" as const,
		role: "family" as const,
		parts: [],
		start: 0,
		end: 1,
	};
	c.add(p, a);
	c.add(p, a);
	c.add(p, { ...a, kind: "place", role: "general" });
	const b = { ...a, term: "林", start: 2, end: 3 };
	c.add(p, b);
	c.add(p, b);
	const arg = {
		mode: "single" as const,
		min: 2,
		take: 5,
		skip: 0,
		role: "family" as const,
		minInterpretations: 2,
	};
	assert.deepEqual(
		results(c, arg).items.map((i) => i.term),
		["森"],
	);
	assert.equal(results(c, { ...arg, minInterpretations: 3 }).total, 0);
	const { definitions } = await import("../src/analysis/dispatch.mts");
	for (const name of ["name_candidates", "name_pairs"]) {
		const field = definitions.find((t) => t.name === name)?.inputSchema
			.properties.minInterpretations;
		assert(field);
		assert.equal(field.default, 1);
	}
});
