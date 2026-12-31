import assert from "node:assert/strict";
import { test } from "node:test";

test("counts printed forms on both sides of an annotation", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const source = {
		base: "x/",
		books: async () => [{ id: "b".repeat(64), folder: "", title: "One" }],
		text: async () => ({
			pages: ["銅（Ｃｕ）と銅(Cu)と鋼(Cu)", "銅(Cu)と銅(どう)、図(ず)"],
		}),
	};
	const result = await execute(
		"annotation_pairs",
		{ vary: "either" },
		source,
		new AbortController().signal,
	);
	assert(result.ok);
	const { total, occurrences, items } = JSON.parse(result.text);
	assert.equal(total, 3);
	assert.equal(occurrences, 5);
	const first = items[0];
	assert.deepEqual(
		[
			first.term,
			first.annotation,
			first.count,
			first.pages,
			first.terms,
			first.annotations,
			first.sample.match,
		],
		["銅", "Cu", 3, 2, 2, 2, "銅（Ｃｕ）"],
	);
});

test("counts variants within the selected books and pages before filtering", async () => {
	const { annotationPairs } = await import(
		"../src/analysis/annotation-pairs.mts"
	);
	const books = ["a", "b"].map((id) => ({
		id: id.repeat(64),
		title: id,
		folder: "",
	}));
	const source = {
		base: "x/",
		books: async () => books,
		text: async (id: string) => ({
			pages:
				id === books[0]?.id
					? ["鉄(Fe)、銅(Cu)", "銀(Ag)と銅(どう)"]
					: ["鋼（Ｃｕ）と銅(Cu)と鉄(Fe)"],
		}),
	};
	const run = (args: object) =>
		annotationPairs.run(args, source, new AbortController().signal);
	const top = await run({ vary: "term", term: "銅", annotation: "Ｃｕ" });
	const first = top.items[0];
	assert(first);
	assert.deepEqual(
		[top.total, first.terms, first.annotations, first.pages, first.books],
		[1, 2, 2, 2, 2],
	);
	assert.equal(first.sample.book, books[0]?.id);
	const firstPages = await run({ vary: "annotation", through: 1 });
	assert.equal(firstPages.total, 0);
	const latin = await run({ vary: "annotation", kind: "latin" });
	assert.equal(latin.total, 0);
	const one = await run({ vary: "term", books: [books[0]?.id] });
	assert.equal(one.total, 0);
	const sorted = await run({ take: 1 });
	assert.equal(sorted.items[0]?.term, "鉄");
	assert.equal(sorted.next, 1);
	const more = await run({ skip: sorted.next });
	assert.equal(more.items[0]?.term, "銅");
	assert.equal(more.next, null);
	assert.equal(more.total, sorted.total);
});

test("rejects excessive distinct notes without returning partial counts", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const pairs = Array.from({ length: 50_001 }, (_, i) => `図(A${i})`);
	const source = {
		base: "x/",
		books: async () => [{ id: "c".repeat(64), folder: "", title: "Many" }],
		text: async () => ({ pages: [pairs.join("")] }),
	};
	const run = () =>
		execute(
			"annotation_pairs",
			{ take: 1 },
			source,
			new AbortController().signal,
		);
	assert.deepEqual(await run(), {
		ok: false,
		text: "The selection exceeds the analysis limit. Choose fewer books.",
	});
	pairs.pop();
	const result = await run();
	assert(result.ok);
	assert.equal(JSON.parse(result.text).total, 50_000);
});
