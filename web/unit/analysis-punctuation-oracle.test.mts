import assert from "node:assert/strict";
import { test } from "node:test";
import {
	aroundReading,
	betweenLetters,
} from "../src/analysis/reading-contexts.mts";

function* strings(n: number, alphabet: string, start = ""): Generator<string> {
	if (n === 0) {
		yield start;
		return;
	}
	for (const char of alphabet) yield* strings(n - 1, alphabet, start + char);
}
test("matches every short punctuation context and gap in source order", () => {
	let checked = 0;
	for (const width of [1, 2]) {
		const contexts = new Map<string, Map<string, string>>();
		for (const side of ["left", "right"]) {
			for (const a of strings(width - (side === "left" ? 1 : 0), "山一")) {
				for (const b of strings(width - (side === "right" ? 1 : 0), "山一")) {
					const left = side === "left" ? `${a}、` : a;
					const right = side === "right" ? `、${b}` : b;
					const matches = contexts.get(left) ?? new Map<string, string>();
					matches.set(right, left + right);
					contexts.set(left, matches);
				}
			}
		}
		for (const text of strings(6, "山一、X\n")) {
			const expected: string[] = [],
				forms: string[] = [];
			for (let i = width; i + width <= text.length; i++) {
				for (let j = i; j <= i + 2 && j + width <= text.length; j++) {
					const middle = text.slice(i, j);
					const around = text.slice(i - width, i) + text.slice(j, j + width);
					const at = around.slice(width - 1, width + 1);
					if (at !== "、山" && at !== "山、" && at !== "、一" && at !== "一、")
						continue;
					if (!/^[山一]*$/u.test(around.replace("、", ""))) continue;
					if (/^[山一]*$/u.test(middle))
						forms.push([i, j, around, middle].join("/"));
					if (["一", "\n一", "一\n"].includes(middle)) {
						const start = i + middle.indexOf("一");
						expected.push([start, around, i - width, j + width].join("/"));
					}
				}
			}
			assert.deepEqual(
				Array.from(
					aroundReading(text, "一", width, "all", undefined, "punctuation"),
					({ left, right, at }) =>
						[at.start, left + right, at.from, at.to].join("/"),
				),
				expected,
				text,
			);
			assert.deepEqual(
				Array.from(
					betweenLetters(text, width, 2, contexts, undefined, "punctuation"),
					({ context, at, form }) =>
						[at.start, at.end, context, form].join("/"),
				),
				forms,
				text,
			);
			checked++;
		}
	}
	assert.equal(checked, 31250);
});
