import { clusters } from "./pages.mts";
import { printedNumber } from "./printed-number.mts";

export const eras = ["明治", "大正", "昭和", "平成", "令和"] as const;
const blank = "[ 　\\t]{0,3}";
const number = "[0-9０-９〇零一二三四五六七八九十百千]{1,7}";
const positional = /^[0-9０-９〇零一二三四五六七八九]{4}$/u;
const separator = "[・.．/／-]";
const edge = "[0-9０-９〇零一二三四五六七八九十百千万億兆]";
const prefix = `(?:(${eras.join("|")}|[明大昭平令])${blank}(?:・${blank})?|(?<!${edge})(?<!${edge}${separator}))`;
const marked = `年(?:${blank}(${number})${blank}月(?:${blank}(${number})${blank}日)?)?`;
const compact = `(?<separator>${separator})${blank}(${number})${blank}\\k<separator>${blank}(${number})(?!${edge}|${separator}${edge})`;
const date = new RegExp(
	`${prefix}(元|${number})${blank}(?:${marked}|${compact})`,
	"gu",
);

export function* printedDates(text: string) {
	const parts = clusters.segment(text);
	for (const hit of text.matchAll(date)) {
		const [form, label, yearText = "", m, d, sep, mm, dd] = hit;
		const era = eras.find((v) => label && v.startsWith(label)) ?? null;
		const year = yearText === "元" && era ? 1 : printedNumber(yearText);
		if (year === null) continue;
		if (!era) {
			const four = positional.test(yearText);
			if (!four && year < 1000) continue;
			if (sep && (!four || !mm || !dd || mm.length > 2 || dd.length > 2))
				continue;
		}
		if (label?.length === 1 && !sep) continue;
		const month = printedNumber(m ?? mm ?? ""),
			day = printedNumber(d ?? dd ?? "");
		if (((m || mm) && month === null) || ((d || dd) && day === null)) continue;
		const start = hit.index,
			end = start + form.length;
		if (
			parts.containing(start)?.index !== start ||
			(end < text.length && parts.containing(end)?.index !== end)
		)
			continue;
		yield {
			start,
			end,
			era,
			year,
			month,
			day,
			format: sep ? "compact" : "marked",
		};
	}
}
