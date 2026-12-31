import assert from "node:assert/strict";
import { test } from "node:test";

test("traces every occurrence of a printed annotation in page order", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "annotation_hits";
	assert(definitions.find((t) => t.name === name)?.annotations.readOnlyHint);
	const book = "a".repeat(64),
		text = "𠮷 銅（Ｃｕ）、鉄(Fe)と銅(Cu)";
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "one", folder: "" }],
		text: async () => ({ pages: [text, "鋼(Cu)"], citations: [54, 55] }),
	};
	const r = await execute(
		name,
		{ annotation: "Cu", take: 1 },
		source,
		new AbortController().signal,
	);
	assert(r.ok);
	const { items, total, pages, next } = JSON.parse(r.text);
	assert.deepEqual([total, pages, next], [3, 2, 1]);
	const hit = items[0];
	assert.equal(hit.match, "銅（Ｃｕ）");
	assert.equal(hit.annotation, "Cu");
	assert.equal(hit.start, text.indexOf("銅"));
	assert.equal(hit.record, "https://host/pages/54");
	assert.equal(text.slice(hit.noteStart, hit.end - 1), "Ｃｕ");
});

test("rejects conflicting and malformed annotation arguments before reading", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	let calls = 0;
	const source = {
		base: "x/",
		books: async () => {
			calls++;
			return [];
		},
		text: async () => ({ pages: [] }),
	};
	for (const name of ["annotation_hits", "annotation_pairs"]) {
		for (const args of [
			{ kind: "kana", annotation: "Fe" },
			{ kind: "latin", annotation: "かな" },
			{ annotation: "1" },
			{ term: " " },
			{ layout: "both" },
			{ term: 0 },
			{ term: "が" },
			{ term: "\u3099" },
			{ annotation: "ー" },
			{ term: "図".repeat(25) },
			{ annotation: "𠮷".repeat(100) },
		]) {
			const result = await execute(
				name,
				args,
				source,
				new AbortController().signal,
			);
			assert.deepEqual(result, {
				ok: false,
				text: "Check the tool arguments.",
			});
		}
	}
	assert.equal(calls, 0);
});

test("preserves case and reports the actual source on each page", async () => {
	const { annotationHits } = await import(
		"../src/analysis/annotation-hits.mts"
	);
	const source = {
		base: "x/",
		books: async () => [{ id: "c".repeat(64), folder: "", title: "Title" }],
		text: async () => ({
			pages: ["別図(CO)", "図", "(Co)と図(CO)と島（Ｃｏ）"],
			originals: { 1: "図(Co)と海(CO)" },
		}),
	};
	const run = (args: object) =>
		annotationHits.run(args, source, new AbortController().signal);
	const r = await run({ source: "original", annotation: "Co" });
	assert.deepEqual(
		r.items.map((x) => [x.page, x.source, x.match]),
		[
			[1, "original", "図(Co)"],
			[3, "current", "島（Ｃｏ）"],
		],
	);
	assert.equal((await run({ source: "current", annotation: "Co" })).total, 1);
	assert.equal((await run({ layout: "joined" })).total, 0);
	assert.equal(
		(await run({ source: "original", annotation: "CO", term: "図" })).total,
		1,
	);
});

test("matches script l in symbols and preserves the printed form", async () => {
	const { annotationHits } = await import(
		"../src/analysis/annotation-hits.mts"
	);
	const source = {
		base: "x/",
		books: async () => [{ id: "a".repeat(64), folder: "", title: "One" }],
		text: async () => ({
			pages: ["金属（Aℓ）と金属(Al)、別名(ＡＬ)、別名(Ⓐl)"],
		}),
	};
	for (const annotation of ["Al", "Aℓ"]) {
		const result = await annotationHits.run(
			{ annotation },
			source,
			new AbortController().signal,
		);
		assert.deepEqual(
			result.items.map((r) => [r.match, r.annotation]),
			[
				["金属（Aℓ）", "Al"],
				["金属(Al)", "Al"],
			],
		);
	}
});
