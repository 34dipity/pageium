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

test("restricts adjacent counts to complete pairs on the requested result page", async () => {
	const api = await import("../src/analysis/mark-borders.mts");
	assert("adjacentBorders" in api);
	const window = new Map([
		["ああ", { left: "あ", right: "あ" }],
		["海山", { left: "海", right: "山" }],
		["が字", { left: "が", right: "字" }],
		["𠮷々", { left: "𠮷", right: "々" }],
	]);
	for (const text of [
		"あああ。海山\u{e0100} 海山 雨風 𠮷々 が字",
		"海山 か\u3099字 海山 あああ。鳥獣",
		"あ\u200dあ 海山\u200d 𠮷々",
	]) {
		const all = [...api.borders(text, { mark: "" })].filter((x) =>
			window.has(x.left + x.right),
		);
		const got = [...api.adjacentBorders(text, window)].sort(
			(a, b) => a.start - b.start,
		);
		assert.deepEqual(got, all);
	}
});

test("checks only the neighbors of a literal mark on a long page", async (t) => {
	const { borders } = await import("../src/analysis/mark-borders.mts");
	const { clusters } = await import("../src/analysis/pages.mts");
	const body = `${"山".repeat(4096)}か\u3099..𠮷..い\u200d山...海。海..山`;
	const parts = clusters.segment(body);
	t.mock.method(clusters, "segment", () => parts);
	const each = t.mock.method(parts, Symbol.iterator);
	const results = [...borders(body, { mark: ".." })];
	assert.deepEqual(
		results.map((x) => [x.left, x.right]),
		[
			["が", "𠮷"],
			["海", "山"],
		],
	);
	assert.equal(each.mock.callCount(), 0);
});
