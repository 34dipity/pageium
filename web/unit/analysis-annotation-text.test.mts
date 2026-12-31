import assert from "node:assert/strict";
import { test } from "node:test";
import { annotations } from "../src/analysis/annotation-text.mts";

test("preserves both source spans and separates wrapped terms from inline pairs", () => {
	const text =
		"𠮷野（ヨシノ）、酸化物(Ｆｅ₂Ｏ₃)と鉄　（Fe）と銅(Cu)。かき（カキ）。ｶﾞﾗｽ(か\u3099らす)。改\r\n行(CR)と森\n(もり)";
	const line = [...annotations(text, "line")];
	assert.deepEqual(
		line.map(({ term, annotation, kind }) => [term, annotation, kind]),
		[
			["𠮷野", "ヨシノ", "kana"],
			["酸化物", "Fe2O3", "latin"],
			["鉄", "Fe", "latin"],
			["銅", "Cu", "latin"],
			["ガラス", "がらす", "kana"],
			["行", "CR", "latin"],
		],
	);
	const joined = [...annotations(text, "joined")];
	assert.deepEqual(
		joined.map((x) => [x.term, x.annotation]),
		[
			["改行", "CR"],
			["森", "もり"],
		],
	);
	for (const x of [...line, ...joined]) {
		assert.equal(
			text.slice(x.start, x.termEnd).replace(/\r?\n/u, "").normalize("NFKC"),
			x.term,
		);
		assert.equal(
			text.slice(x.noteStart, x.end - 1).normalize("NFKC"),
			x.annotation,
		);
	}
});

test("keeps valid boundaries and rejects incomplete pairings", () => {
	for (const gap of ["\n", "\r\n", "\r", "\u2028", "\u2029"]) {
		const text = `沼${gap}沢（A）と島${gap}  (しま)。森${gap}${gap}村（むら）`;
		const joined = [...annotations(text, "joined")];
		assert.deepEqual(
			joined.map((x) => [x.term, text.slice(x.start, x.termEnd)]),
			[
				["沼沢", `沼${gap}沢`],
				["島", "島"],
			],
		);
		assert.deepEqual(
			[...annotations(text, "line")].map((x) => x.term),
			["沢", "村"],
		);
	}
	const term = "𠮷".repeat(24);
	assert.equal([...annotations(`${term}（ヨシ）`, "line")][0]?.term, term);
	const ivs = "葛\u{e0101}飾";
	assert.equal([...annotations(`${ivs}（カツシカ）`, "line")][0]?.term, ivs);
	for (const invalid of [
		"図（A)",
		"図(A）",
		"図(2)",
		"図(ー)",
		"図(Ａ Ｂ)",
		"図(A\nB)",
		"\u{e0101}（ヨシ）",
		"甲         (A)",
		"図(ア1)",
		"図（㍿）",
		`島${term}(A)`,
		`字(${"A".repeat(25)})`,
	]) {
		assert.deepEqual([...annotations(invalid, "line")], [], invalid);
	}
});

test("recognizes short printed phrases and mineral labels without loose spacing", async () => {
	const { noteKind } = await import("../src/analysis/annotation-text.mts");
	const line =
		"率（ＴＰＲ：Ｔｒｕｅ　Ｐｏｓｉｔｉｖｅ　Ｒａｔｅ）と鉱物(Ｗu\u0308stite:FeO)、鉱物（Goethite:α-FeO・OH）と名(オキ・ナワ)と名（O'Connor）";
	const pairs = [...annotations(line, "line")];
	assert.deepEqual(
		pairs.map((p) => [p.annotation, p.kind]),
		[
			["TPR:True Positive Rate", "latin"],
			["Wüstite:FeO", "latin"],
			["Goethite:α-FeO・OH", "latin"],
			["オキ・ナワ", "kana"],
			["O'Connor", "latin"],
		],
	);
	for (const x of pairs)
		assert.equal(
			line.slice(x.noteStart, x.end - 1).normalize("NFKC"),
			x.annotation,
		);
	for (const s of [
		" False",
		"End ",
		"Two  words",
		"First\tsecond",
		"Ａ Ｂ",
		"A'",
		"'Test'",
		"X・",
		"・カ",
		"カ・・ナ",
		"・",
		"ギリシャα",
		"x=1",
		"α",
		"Ⅳ",
		"a\u0308\u0308",
		"Rate\u200b",
		"A:甲",
	])
		assert.equal(noteKind(s), undefined, s);
});
