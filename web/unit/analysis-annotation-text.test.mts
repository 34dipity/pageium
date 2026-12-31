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
