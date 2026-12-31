import { printedNumber } from "./printed-number.mts";

const numeral =
	/^(?:[0-9０-９零〇一二三四五六七八九]{1,2}|[一二三四五六七八九]?十[一二三四五六七八九]?)$/u;
function missing(part: string) {
	return (
		part === "" ||
		(/[□〓\uFFFD]/u.test(part) &&
			/^[0-9０-９零〇一二三四五六七八九十□〓\uFFFD]{1,3}$/u.test(part))
	);
}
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
	if (range && (!left || !right)) return null;
	if (second === null && !missing(right)) return null;
	if (
		month === null &&
		!missing(left) &&
		!(!range && second !== null && /^\p{Ideographic}$/u.test(left))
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
	else if (month === null || (second === null && right)) kind = "unclear";
	else if (range) kind = "range";
	else kind = day === null ? "month" : "day";
	return { kind, month, day, throughMonth };
}
