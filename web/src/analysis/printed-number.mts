const units = new Map([
	["千", 1000],
	["百", 100],
	["十", 10],
]);
const digits = "〇一二三四五六七八九";
export function printedNumber(form: string) {
	if (/^[0-9０-９〇零一二三四五六七八九]{1,4}$/u.test(form)) {
		let value = 0;
		for (const ch of form.normalize("NFKC")) {
			const number = digits.indexOf(ch);
			value =
				value * 10 + (number >= 0 ? number : ch === "零" ? 0 : Number(ch));
		}
		return value;
	}
	if (!/^[一二三四五六七八九十百千]{1,7}$/u.test(form)) return null;
	let total = 0,
		pending = 0,
		limit = 10000;
	for (const ch of form) {
		const unit = units.get(ch);
		if (unit !== undefined) {
			if (unit >= limit) return null;
			total += (pending || 1) * unit;
			limit = unit;
			pending = 0;
		} else {
			if (pending) return null;
			pending = digits.indexOf(ch);
		}
	}
	return total + pending;
}
