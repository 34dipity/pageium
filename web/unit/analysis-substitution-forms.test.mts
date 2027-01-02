import assert from "node:assert/strict";
import test from "node:test";

test("counts edits across distinct letter pairs and skips unrelated forms", async () => {
	const api = await import("../src/analysis/substitution-forms.mts").catch(
		() => null,
	);
	assert(api);

	const pages = [
		["海11出。海11出。空0晴", "海に出。海に出。空七晴"],
		["丘11咲。雨、音", "丘に咲。雨の音"],
		["畑11降", "畑に降"],
		["野11花", "野の花"],
		["11雨。子11鳥", "に雨。子どり鳥"],
		["夜11空", "夜に空"],
	].map(([original = "", text = ""], i) => ({
		original,
		text,
		book: i === 5 ? "b" : "a",
		url: "x",
		page: i + 1,
	}));
	const { groups, indexed } = api.substitutionForms(pages, "same_book");
	assert.equal(indexed, 6);
	const a = groups.get("a")?.get("11");
	assert(a);
	assert.deepEqual(
		[
			a.left,
			a.right,
			a.input,
			a.forms.size,
			a.forms.get("に")?.on.size,
			a.forms.get("に")?.count,
		],
		["", "", "11", 2, 3, 4],
	);
	assert.equal(groups.get("b")?.get("11")?.forms.get("に")?.count, 1);
	assert.equal(
		api
			.substitutionForms(pages, "selection")
			.groups.get("")
			?.get("11")
			?.forms.get("に")?.on.size,
		4,
	);
	for (const form of "＝ 1. (1) （２） １： 9: 三十 二二 亜１２ か\u3099 𠮷".split(
		" ",
	))
		assert(api.imported.accepts(form));
	for (const form of "|三、|・|2a.|a:|.|(1）|(2|(要)|a b|abcd|\n|\udfff|*".split(
		"|",
	))
		assert(!api.imported.accepts(form));
	for (const form of ["に", "き\u3099", "𠮷", "家\u{e0101}"])
		assert(api.replacement.accepts(form));
	for (const form of ["かき", "ｱｲ", "七", "零", "〇", "7", "!", null])
		assert(!api.replacement.accepts(form));
});
