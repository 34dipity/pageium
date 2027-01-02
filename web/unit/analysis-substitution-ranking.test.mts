import assert from "node:assert/strict";
import test from "node:test";
import { substitutionForms } from "../src/analysis/substitution-forms.mts";

test("keeps katakana intact without nearby hiragana", async () => {
	const api = await import("../src/analysis/substitution-ranking.mts").catch(
		() => null,
	);
	assert(api);
	const pages = ["海ニ出", "丘ニ登", "山ニ行。", "山ニ行く", "駅ニ着。"].map(
		(original, i) => ({
			original,
			text: i < 2 ? original.replace("ニ", "に") : original,
			url: "ref",
			page: i + 1,
			book: "a",
		}),
	);
	const scan = api.occurrences(
		substitutionForms(pages, "selection").groups.get("") ?? new Map(),
		{ minPages: 2 },
	);
	const matches = (text: string) =>
		Array.from(
			scan({ page: 6, book: "a", url: "ref", text }, text),
			(r) => r.output,
		);
	for (const text of [
		"発達ニ必要ナル設備",
		"山ニ行。",
		"山ニ行123456る",
		"山ニ行キ\n山ニ行。",
	])
		assert.deepEqual(matches(text), []);
	for (const text of ["山ニ行く", "駅ニ着12345く", "ら12345山ニ行"])
		assert.deepEqual(matches(text), ["に"]);
});

test("requires two independent uses for each observed page and the target", async () => {
	const api = await import("../src/analysis/substitution-ranking.mts");
	assert.equal(typeof api.evidenceFor, "function");
	const hit = { left: "川", input: "11", right: "行", output: "に", pages: 4 };
	const sample = {
		page: { text: "川に行", book: "a", page: 1, url: "ref" },
		start: 0,
	};
	function estimate(l: number, r: number, observed: number, proposed: number) {
		const support = new Map([
			["川11", l],
			["11行", r],
			["川11行", observed],
			["川に行", proposed],
		]);
		return api.evidenceFor(
			hit,
			(term) => ({ pages: support.get(term) ?? 0, sample }),
			2,
		);
	}
	assert.equal(estimate(2, 1, 1, 4)?.score, 8);
	assert.equal(estimate(2, 1, 1, 3), undefined);
	assert.equal(estimate(3, 0, 0, 2), undefined);
	assert.equal(estimate(0, 3, 0, 2), undefined);
	assert.equal(estimate(2, 2, 2, 6)?.phrase, sample);
});
test("ranks only substitutions supported outside the target page", async () => {
	const api = await import("../src/analysis/substitution-ranking.mts");
	assert.equal(typeof api.rankSubstitutions, "function");

	const pages = [
		[
			"海11行。山11登。海11行。川に行。川に行。",
			"海に行。山に登。海に行。川に行。川に行。",
		],
		["庭11咲。庭11咲。風11音。", "庭に咲。庭に咲。風の音。"],
		["道11出。風11先。", "道に出。風の先。"],
		["島11住。", "島に住。"],
		[undefined, "川11行。川11行。川の行。庭に咲。"],
		[undefined, "川に行。川の行。"],
		[undefined, "川の行。"],
	].map(([original, text = ""], i) => ({
		original,
		text,
		page: i + 1,
		book: i < 4 ? "a" : "b",
		url: "ref",
	}));
	const args = {
		minPages: 2,
		maxPairPages: 2,
		target: "unreviewed",
		evidence: "selection",
	} as const;
	const run = api.rankSubstitutions;
	const ranked = run(pages, args);
	assert.deepEqual([ranked.indexed, ranked.targets, ranked.coarse], [9, 3, 0]);
	assert.deepEqual(
		ranked.rows.map((r) => [
			r.output,
			r.start,
			r.pages,
			r.count,
			r.proposed,
			r.score,
			r.competing,
		]),
		[
			["に", 1, 4, 7, 2, 8, 1],
			["に", 6, 4, 7, 2, 8, 1],
			["の", 1, 2, 2, 2, 4, 1],
			["の", 6, 2, 2, 2, 4, 1],
		],
	);
	assert.equal(run(pages, { ...args, evidence: "same_book" }).rows.length, 0);
	assert.equal(run(pages, { ...args, minPages: 3 }).rows.length, 2);
	assert.equal(run(pages, { ...args, imported: "1" }).rows.length, 0);
	assert.equal(run(pages, { ...args, replacement: "の" }).rows.length, 2);
	assert.equal(run(pages.slice(1), args).rows.length, 2);
	assert.equal(run(pages.slice(1), args).rows[0]?.output, "の");
});
