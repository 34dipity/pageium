import assert from "node:assert/strict";
import { test } from "node:test";

test("finds an exact mark between adjacent graphemes without crossing spaces", async () => {
	const api = await import("../src/analysis/mark-borders.mts").catch(
		() => null,
	);
	assert(api);
	const text =
		"𠮷」か\u3099」い 海」市 わ」 け て\n」い 本\u{e0101}」々。と..と。え」お\u200d";
	const all = Array.from(api.borders(text, { mark: "」" }));
	assert.deepEqual(
		all.map((x) => [x.left, x.right]),
		[
			["𠮷", "が"],
			["が", "い"],
			["海", "市"],
			["本\u{e0101}", "々"],
		],
	);
	for (const x of all) {
		assert.equal(text.slice(x.start, x.end), "」");
		assert.equal(text.slice(x.from, x.start).normalize("NFC"), x.left);
		assert.equal(text.slice(x.end, x.to).normalize("NFC"), x.right);
	}
	const count = (mark: string, left?: string, right?: string) =>
		Array.from(api.borders(text, { mark, left, right })).length;
	assert.equal(count("」", "か\u3099", "い"), 1);
	assert.equal(count("」", undefined, "が"), 1);
	assert.equal(count("."), 0);
	assert.equal(count(".."), 1);
	assert.equal(
		Array.from(api.borders("と」い山」町", { mark: "」", script: "kana" }))
			.length,
		1,
	);
	assert.equal(Array.from(api.borders("あああ", { mark: "" })).length, 2);
});
