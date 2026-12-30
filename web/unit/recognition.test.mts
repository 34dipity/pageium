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

test("separates list markers and item numbers from damaged body text", () => {
	assert.equal(findings("共有する\n　□ 公開範囲\n□ ご注意").unreadable, 0);
	assert.equal(findings("日本語の文□本読み").unreadable, 1);
	assert.equal(findings("日本語の文 □ 本読み").unreadable, 1);
	assert.equal(
		findings("「1）例」「a）例」「補足2）」「定義（通常）」").bracket,
		0,
	);
	assert.equal(findings("「見出し』").bracket, 1);
	assert.equal(findings("「文中の）").bracket, 1);
	assert.equal(findings("「例1）と別例』").bracket, 1);
	assert.equal(findings(" \n ").empty, 1);
});
