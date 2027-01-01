import { kanjiAmount } from "./kanji-amount.mts";
export const cellLimit = 40;
export const fractionPlaces = cellLimit - 2;
const digits = "〇一二三四五六七八九";
const valid = /^[0-9０-９〇零一二三四五六七八九.,，．、]+$/u;
const grouped = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/u;
export type Comma = "standard" | "thousands" | "decimal";

export const unitSuffixes = [
	"人",
	"名",
	"世帯",
	"戸",
	"票",
	"件",
	"頭",
	"匹",
	"本",
	"枚",
	"個",
	"台",
	"冊",
	"回",
	"日",
	"円",
	"銭",
	"厘",
	"弗",
	"仙",
	"ドル",
	"%",
	"％",
	"坪",
	"反",
	"町歩",
	"石",
	"升",
	"斤",
	"貫",
	"匁",
	"トン",
	"キロ",
	"ha",
	"kg",
	"m",
	"mm",
] as const;

export type Notation = {
	suffix?: (typeof unitSuffixes)[number];
	middleDot?: "decimal";
	kanji?: "digits" | "units";
	negativeMark?: "none" | "△" | "▲";
};

export function amount(
	text: string,
	comma: Comma,
	notation: Notation = {},
): bigint | null {
	if (text.length > cellLimit) return null;
	const sign = /^[+＋−－△▲-]/u.exec(text)?.[0] ?? "";
	if ((sign === "△" || sign === "▲") && sign !== notation.negativeMark)
		return null;
	const factor = !sign || sign === "+" || sign === "＋" ? 1n : -1n;
	const suffix = notation.suffix ?? "";
	if (!text.endsWith(suffix)) return null;
	const raw = text.slice(sign.length, text.length - suffix.length);
	const body =
		notation.middleDot === "decimal" ? raw.replaceAll("・", ".") : raw;
	if (notation.kanji === "units" && /[十百千万億兆]/u.test(body)) {
		const value = kanjiAmount(body);
		return value === null
			? null
			: factor * value * 10n ** BigInt(fractionPlaces);
	}
	if (!valid.test(body)) return null;
	let form = body
		.normalize("NFKC")
		.replace(/[〇零一二三四五六七八九]/gu, (ch) =>
			ch === "零" ? "0" : String(digits.indexOf(ch)),
		);
	if (form.includes("、")) {
		if (comma === "standard" || (comma === "thousands" && form.includes(",")))
			return null;
		form = form.replaceAll("、", comma === "thousands" ? "," : ".");
	}
	if (!grouped.test(form)) return null;
	const [whole, fraction = ""] = form.replaceAll(",", "").split(".");
	return factor * BigInt(`${whole}${fraction.padEnd(fractionPlaces, "0")}`);
}

export function decimal(units: bigint) {
	const s = (units < 0n ? -units : units)
		.toString()
		.padStart(fractionPlaces + 1, "0");
	const whole = s.slice(0, -fractionPlaces);
	const part = s.slice(-fractionPlaces).replace(/0+$/u, "");
	return `${units < 0n ? "-" : ""}${whole}${part ? `.${part}` : ""}`;
}

export function roundedRatio(
	numerator: bigint | null,
	denominator: bigint | null,
	scale: number,
	places: number,
	rounding: "nearest" | "truncate",
) {
	if (numerator === null || denominator === null || denominator === 0n)
		return null;
	const scaled = numerator * BigInt(scale) * 10n ** BigInt(places);
	const negative = scaled < 0n !== denominator < 0n;
	const top = scaled < 0n ? -scaled : scaled;
	const bottom = denominator < 0n ? -denominator : denominator;
	const up = rounding === "nearest" && (top % bottom) * 2n >= bottom;
	const result = top / bottom + (up ? 1n : 0n);
	return (negative ? -result : result) * 10n ** BigInt(fractionPlaces - places);
}
