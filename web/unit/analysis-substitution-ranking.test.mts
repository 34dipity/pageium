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
