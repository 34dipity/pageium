import assert from "node:assert/strict";
import test from "node:test";

test("finds overlapping inputs at whole characters and preserves numeric dates", async () => {
	const api = await import("../src/analysis/substitution-matches.mts").catch(
		() => null,
	);
	assert(api);

	const inputs = "11 1. 1: (1) １ 11二 二二 か か\u3099 𠮷 ひ 同三".split(" ");
	const index = api.indexInputs(
		inputs.map((input) => ({ left: "", right: "", input, forms: new Map() })),
	);
	const matches = (s: string) =>
		Array.from(api.inputHits(s, index), (r) => [
			r.start,
			r.end,
			r.left,
			r.value.input,
			r.right,
		]);
	assert.deepEqual(matches("海二二二空。山11二月。川１岸"), [
		[1, 3, "海", "二二", "二"],
		[2, 4, "二", "二二", "空"],
		[7, 9, "山", "11", "二"],
		[7, 10, "山", "11二", "月"],
		[13, 14, "川", "１", "岸"],
	]);
	assert.deepEqual(matches("𠮷か\u3099花。う𠮷山\u{e0101}"), [
		[2, 4, "𠮷", "か\u3099", "花"],
		[7, 9, "う", "𠮷", "山\u{e0101}"],
	]);
	assert.deepEqual(matches("ひ春。夜ひ。流\nひ音。川ひ\u3099森。音ひ"), []);
	assert.deepEqual(matches("1.川の水。都1.行。1:20。雨1:濡"), [
		[7, 9, "都", "1.", "行"],
		[17, 19, "雨", "1:", "濡"],
	]);
	assert.deepEqual(matches("(1)海。駅(1)着"), [[6, 9, "駅", "(1)", "着"]]);
	assert.deepEqual(matches("7月11日) １２月１日。3月11日"), []);
	const offsets = (s: string) => matches(s).map((v) => v[0]);
	assert.deepEqual(offsets("四月11日本。7月11日本"), [2, 9]);
	assert.equal(matches("１３月11日。0月11日｡123月11日").length, 3);

	assert.deepEqual(matches("発同三十分着。発同三十一分着。"), []);
	assert.equal(matches("発同三十人。舟同三行。").length, 2);
	assert.deepEqual(offsets("7月11日あ。7月11日５。"), [2, 9]);
});
