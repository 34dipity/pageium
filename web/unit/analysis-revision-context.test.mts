import assert from "node:assert/strict";
import { test } from "node:test";
import { clusters } from "../src/analysis/pages.mts";
import { phraseChange } from "../src/analysis/revision-context.mts";
import { differences } from "../src/analysis/revision-spans.mts";

const page = { book: "a", page: 1, url: "u" };
function local(original: string, text: string, width = 2) {
	const delta = [...differences([{ ...page, text, original }])][0];
	assert(delta);
	return {
		delta,
		width,
		before: clusters.segment(original),
		after: clusters.segment(text),
	};
}
test("anchor each short change between unchanged Japanese letters", () => {
	const scan = (original: string, text: string, width?: number) =>
		phraseChange(local(original, text, width));
	const left = "𠮷は\u3099",
		right = "人\u{E0100}ｶﾞ";
	assert.deepEqual(scan(`${left}11${right}`, `${left}に${right}`), {
		left,
		right,
		input: "11",
		output: "に",
	});
	assert.deepEqual(scan("今年も海辺", "今年海辺"), {
		left: "今年",
		right: "海辺",
		input: "も",
		output: "",
	});
	assert.deepEqual(scan("今年海辺", "今年も海辺"), {
		left: "今年",
		right: "海辺",
		input: "",
		output: "も",
	});
	assert.equal(scan("海0を見る", "海のを見る"), undefined);
	assert.equal(scan("今年か。海辺", "今年に。海辺"), undefined);
	assert.equal(scan("今年か海辺", "今年に海岸"), undefined);
	assert.equal(scan("今年。海辺", "今年の海辺", 3), undefined);
});

test("skip long changes and controls", () => {
	const localEdit = (word: string) => local("台風雨予報", `台風${word}予報`);
	assert.equal(phraseChange(localEdit("𠮷".repeat(4)))?.output, "𠮷".repeat(4));
	for (const part of [
		"森".repeat(5),
		"𠮷".repeat(5),
		"\n",
		"\u2028",
		"\ud800",
		"\u200b",
		"風".repeat(150),
	]) {
		assert.equal(phraseChange(localEdit(part)), undefined);
	}
});
