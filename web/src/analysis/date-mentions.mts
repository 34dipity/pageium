import { excerpt } from "./concordance.mts";
import type { Page } from "./corpus.mts";
import { type eras, printedDates, wrappedDates } from "./printed-dates.mts";

interface Options {
	source: "original" | "current";
	era?: (typeof eras)[number] | "unmarked";
	year?: number;
	unmarkedYear?: number;
	line?: "single" | "wrapped";
	precision?: "all" | "year" | "month" | "day" | "fiscal";
	month?: number;
	day?: number;
	format: "all" | "marked" | "compact";
	range: "all" | "in_range" | "out_of_range";
	skip: number;
	take: number;
}
export function dateMentions(selection: Page[], a: Options) {
	const items = [];
	let pages = 0,
		total = 0,
		outOfRange = 0;
	const find = a.line === "wrapped" ? wrappedDates : printedDates;
	for (const p of selection) {
		const source = p.original === undefined ? "current" : a.source;
		const page =
			source === "original" ? { ...p, text: p.original ?? p.text } : p;
		let found = false;
		for (const hit of find(page.text)) {
			const { era, year, month, day, format, start, end } = hit;
			if (
				(a.era !== undefined && a.era !== (era ?? "unmarked")) ||
				(a.year !== undefined && a.year !== year) ||
				(a.unmarkedYear !== undefined && a.unmarkedYear !== hit.unmarkedYear) ||
				(a.precision !== undefined &&
					a.precision !== "all" &&
					hit.precision !== a.precision) ||
				(a.month !== undefined && a.month !== month) ||
				(a.day !== undefined && a.day !== day) ||
				(a.format !== "all" && a.format !== format)
			)
				continue;
			const outside = [];
			if (!year) outside.push("year");
			if (era && hit.unmarkedYear === 0) outside.push("unmarkedYear");
			if (month !== null && (month < 1 || month > 12)) outside.push("month");
			if (day !== null && (day < 1 || day > 31)) outside.push("day");
			const range = outside.length ? "out_of_range" : "in_range";
			if (a.range !== "all" && range !== a.range) continue;
			if (!found) pages++;
			found = true;
			if (outside.length) outOfRange++;
			if (total++ < a.skip || items.length >= a.take) continue;
			items.push({ ...excerpt(page, start, end), ...hit, source, outside });
		}
	}
	const next = a.skip + a.take < total ? a.skip + a.take : null;
	return { source: a.source, total, pages, outOfRange, items, next };
}
