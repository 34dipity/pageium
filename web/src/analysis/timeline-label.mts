import { printedNumber } from "./printed-number.mts";

const numeral =
	/^(?:[0-9０-９零〇一二三四五六七八九]{1,2}|[一二三四五六七八九]?十[一二三四五六七八九]?)$/u;
const missing = /^[□〓\uFFFD]?$/u;
export const labelKinds = [
	"day",
	"month",
	"range",
	"unclear",
	"invalid",
] as const;
function lengthOfMonth(year: number, month: number) {
	if (month !== 2) return [4, 6, 9, 11].includes(month) ? 30 : 31;
	return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
}
export function timelineLabel(year: number, label: string) {
	const pair = /^([^・～]{0,3})([・～])([^・～]{0,3})$/u.exec(label);
	if (!pair) return null;
	const [, left = "", mark, right = ""] = pair;
	const month = numeral.test(left) ? printedNumber(left) : null;
	const second = numeral.test(right) ? printedNumber(right) : null;
	const range = mark === "～";
	if (range && (month === null || second === null)) return null;
	if (second === null && !missing.test(right)) return null;
	if (
		month === null &&
		!missing.test(left) &&
		!(second !== null && /^\p{Ideographic}$/u.test(left))
	)
		return null;
	const day = range ? null : second,
		throughMonth = range ? second : null;
	const outside =
		(month !== null && (month < 1 || month > 12)) ||
		(day !== null &&
			(day < 1 || day > (month === null ? 31 : lengthOfMonth(year, month)))) ||
		(throughMonth !== null &&
			(throughMonth > 12 || throughMonth < (month ?? 1)));
	let kind: (typeof labelKinds)[number];
	if (outside) kind = "invalid";
	else if (range) kind = "range";
	else if (month === null || (day === null && right)) kind = "unclear";
	else kind = day === null ? "month" : "day";
	return { kind, month, day, throughMonth };
}
