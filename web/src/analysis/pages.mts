import { createHash } from "node:crypto";
import type { Page } from "./corpus.mts";

import { AnalysisError } from "./problems.mts";
export const clusters = new Intl.Segmenter("ja", { granularity: "grapheme" });

export function cite({ book, page, url, record, original }: Page) {
	return { book, page, url, record, reviewed: original !== undefined };
}

export function pageReading(pages: Page[], number: number, imported: boolean) {
	const page = pages.find((value) => value.page === number);
	if (!page) throw new AnalysisError("page");
	const text = imported ? page.original : page.text;
	if (text === undefined) throw new AnalysisError("original");
	return {
		...cite(page),
		source: imported ? "original" : "current",
		text,
		digest: createHash("sha256").update(text).digest("hex"),
	};
}

export function readPage(
	pages: Page[],
	number: number,
	start: number,
	size: number,
	imported: boolean,
) {
	const { text, ...citation } = pageReading(pages, number, imported);
	const parts = clusters.segment(text);
	if (start !== text.length && parts.containing(start)?.index !== start)
		throw new AnalysisError("boundary");
	const end = parts.containing(start + size)?.index ?? text.length;
	if (end === start && start < text.length) throw new AnalysisError("size");
	return {
		...citation,
		start,
		end,
		next: end < text.length ? end : null,
		text: text.slice(start, end),
	};
}
