import { clusters } from "./pages.mts";
import { printedNumber } from "./printed-number.mts";

export const eras = ["明治", "大正", "昭和", "平成", "令和"] as const;
const blank = "[ 　\\t]{0,3}";
const number = "[0-9０-９〇零一二三四五六七八九十百千]{1,7}";
const positional = /^[0-9０-９〇零一二三四五六七八九]{4}$/u;
const separator = "[・.．/／-]";
const edge = "[0-9０-９〇零一二三四五六七八九十百千万億兆]";
const short = `[明大昭平令](?=${blank}(?:・${blank})?(?:元|${number})${blank}${separator})`;
const prefix = `(?:(${eras.join("|")}|${short})${blank}(?:・${blank})?|(?<!${edge})(?<!${edge}${separator}))`;
const other = `(?:([(（])${blank}(${eras.join("|")})?(元|${number})${blank}([)）])${blank})?`;
const marked = `${other}年(?:度|${blank}(?<monthText>${number})${blank}月(?:${blank}(?<dayText>${number})${blank}日)?)?`;
const between = `${blank}${separator}${blank}`;
const compact = `(?<!${edge}${between}${number}${blank})(?<separator>${separator})${blank}(?<compactMonth>${number})${blank}\\k<separator>${blank}(?<compactDay>${number})(?!${edge}|${between}${edge})`;
const date = new RegExp(
	`${prefix}(元|${number})${blank}(?:${marked}|${compact})`,
	"gu",
);

function years(hit: RegExpMatchArray) {
	const [, label, first = "", open, secondLabel, second, close] = hit;
	if (open) {
		if (
			(open === "(") !== (close === ")") ||
			Boolean(label) === Boolean(secondLabel)
		)
			return null;
		if (!positional.test(label ? (second ?? "") : first)) return null;
	}
	const name = label ?? secondLabel;
	const era = eras.find((v) => name && v.startsWith(name)) ?? null;
	const form = secondLabel ? (second ?? "") : first;
	const year = form === "元" && era ? 1 : printedNumber(form);
	if (year === null || (!era && year < 1000 && !positional.test(first)))
		return null;
	const unmarkedYear = era
		? printedNumber(label ? (second ?? "") : first)
		: year;
	return { era, year, unmarkedYear };
}
export function* printedDates(text: string) {
	let parts: Intl.Segments | undefined;
	for (const hit of text.matchAll(date)) {
		const [form, label, first = ""] = hit;
		const {
			monthText: m,
			dayText: d,
			separator: sep,
			compactMonth: mm,
			compactDay: dd,
		} = hit.groups ?? {};
		const parsed = years(hit);
		if (!parsed || (!sep && label?.length === 1)) continue;
		if (
			sep &&
			!parsed.era &&
			(!positional.test(first) || !mm || !dd || mm.length > 2 || dd.length > 2)
		)
			continue;
		const month = printedNumber(m ?? mm ?? ""),
			day = printedNumber(d ?? dd ?? "");
		if (((m || mm) && month === null) || ((d || dd) && day === null)) continue;
		parts ??= clusters.segment(text);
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
			...parsed,
			month,
			day,
			precision: form.endsWith("年度")
				? "fiscal"
				: day !== null
					? "day"
					: month !== null
						? "month"
						: "year",
			format: sep ? "compact" : "marked",
		};
	}
}

const dateChars =
	"[0-9０-９〇零一二三四五六七八九十百千明治大正昭和平成令元年月日度(（)） 　\\t]";
const split = new RegExp(`(?<=${dateChars})\\r?\\n(?=${dateChars})`, "gu");
export function* wrappedDates(text: string) {
	for (const gap of text.matchAll(split)) {
		const left = text.slice(Math.max(0, gap.index - 96), gap.index);
		const offset = gap.index - left.length + left.lastIndexOf("\n") + 1;
		const right = gap.index + gap[0].length;
		const joined =
			text.slice(offset, gap.index) +
			text
				.slice(right, right + 96)
				.split("\n", 1)
				.join("");
		if (joined.length < 4 || !joined.includes("年")) continue;
		for (const hit of printedDates(joined)) {
			const start = hit.start + offset;
			const end = hit.end + offset + gap[0].length;
			if (hit.format === "marked" && start < gap.index && end > right)
				yield { ...hit, start, end };
		}
	}
}
