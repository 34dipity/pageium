import assert from "node:assert/strict";
import { plainText } from "../related-pages.mts";
import { sourceSpan } from "./alignment.mts";

export function passageSpan(text: string, character: number, passage: string) {
	const plain = plainText(text);
	const start = Array.from(plain).slice(0, character).join("").length;
	assert(passage && plain.startsWith(passage, start));
	let spaced = true;
	const span = sourceSpan(
		text,
		{ start, end: start + passage.length },
		(part) => {
			let value = part
				.normalize("NFKC")
				.replace(/[\u200b\ufeff]/gu, "")
				.replace(/\s+/gu, " ");
			if (spaced && value.startsWith(" ")) value = value.slice(1);
			if (value) spaced = value.endsWith(" ");
			return value;
		},
	);
	assert(span);
	return span;
}
