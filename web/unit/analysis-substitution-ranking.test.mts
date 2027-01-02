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
