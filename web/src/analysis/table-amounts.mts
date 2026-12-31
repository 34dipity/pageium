export const cellLimit = 40;
const fractionPlaces = cellLimit - 2;
const digits = "〇一二三四五六七八九";
const valid = /^[0-9０-９〇零一二三四五六七八九+＋−－.,，．、-]+$/u;
const grouped = /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/u;
export type Comma = "standard" | "thousands" | "decimal";

export function amount(text: string, comma: Comma): bigint | null {
	if (text.length > cellLimit || !valid.test(text)) return null;
	let form = text
		.normalize("NFKC")
		.replaceAll("−", "-")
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
	return BigInt(`${whole}${fraction.padEnd(fractionPlaces, "0")}`);
}

export function decimal(units: bigint) {
	const s = (units < 0n ? -units : units)
		.toString()
		.padStart(fractionPlaces + 1, "0");
	const whole = s.slice(0, -fractionPlaces);
	const part = s.slice(-fractionPlaces).replace(/0+$/u, "");
	return `${units < 0n ? "-" : ""}${whole}${part ? `.${part}` : ""}`;
}
