import assert from "node:assert/strict";
import { fold } from "../page-text.mts";
import { plainText, type RelatedPage } from "../related-pages.mts";
import { sourceSpan } from "./alignment.mts";

export function passageSpan(
	text: string,
	character: number,
	passage: string,
	within = { start: 0, end: passage.length },
) {
	const plain = plainText(text);
	const start = Array.from(plain).slice(0, character).join("").length;
	assert(passage && plain.startsWith(passage, start));
	let spaced = true;
	const span = sourceSpan(
		text,
		{ start: start + within.start, end: start + within.end },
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

export function passageFocus(
	text: string,
	{ character, passage }: RelatedPage,
	required: string,
) {
	const at = fold(passage).indexOf(required);
	assert(at >= 0);
	const within = sourceSpan(
		passage,
		{ start: at, end: at + required.length },
		fold,
	);
	assert(within);
	const { start, end } = passageSpan(text, character, passage, within);
	return {
		start,
		end,
		match: end - start > 512 ? null : text.slice(start, end),
	};
}
