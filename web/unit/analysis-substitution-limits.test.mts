import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";
import { substitutionForms } from "../src/analysis/substitution-forms.mts";
import { occurrences } from "../src/analysis/substitution-ranking.mts";

test("rejects excess substitutions before returning a partial page", async () => {
	const book = "d".repeat(64);
	const pages = [
		"山に登",
		"海に出",
		"花に水",
		"花に水",
		"花11水。".repeat(50_001),
	];
	const originals = { 1: "山11登", 2: "海11出" };
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, folder: "", title: "Garden" }],
		text: async () => ({ pages, originals }),
	};
	const run = (patch: object) =>
		execute(
			"substitution_candidates",
			{ take: 1, ...patch },
			source,
			new AbortController().signal,
		);
	assert.deepEqual(await run({}), {
		ok: false,
		text: "The selection exceeds the analysis limit. Choose fewer books.",
	});
	assert((await run({ through: 4 })).ok);
	assert((await run({ imported: "0" })).ok);
	const [first, second] = pages;
	assert(first && second);
	const p = (page: number, text: string, original?: string) => ({
		book,
		page,
		text,
		original,
		url: "ref",
	});
	const sample = [
		p(1, first, originals[1]),
		p(2, second, originals[2]),
		p(3, "花11水。花11水。"),
	];
	const { groups } = substitutionForms(sample, "selection");
	const scan = occurrences(
		groups.get("") ?? new Map(),
		{ minPages: 1 },
		{ remaining: 2 },
	);
	const target = sample[2];
	assert(target);
	assert.equal(Array.from(scan(target, target.text)).length, 2);
	assert.throws(() => Array.from(scan(target, target.text)), {
		stage: "scope",
	});
});
