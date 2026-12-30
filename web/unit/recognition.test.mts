import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReading, findings } from "../src/recognition.mts";

test("keeps particles common words and measurements out of suggestions", () => {
	for (const text of [
		"サービスへログイン",
		"口コミ",
		"力コブ",
		"二キロ",
		"八トン",
		"計二メートル",
		"総額八ドル",
		"二ヘクタール",
	]) {
		assert.equal(findings(text).lookalike, 0, text);
		assert.equal(checkReading(text), null, text);
	}
	const line = "サービスへログイン。八キロ。マイク口ホンとサ一ビス";
	assert.equal(findings(line).lookalike, 2);
	assert.equal(
		checkReading(line)?.text,
		"サービスへログイン。八キロ。マイクロホンとサービス",
	);
});
