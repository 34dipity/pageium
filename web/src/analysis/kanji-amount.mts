import { printedNumber } from "./printed-number.mts";

const scales = [
	["兆", 1000000000000n],
	["億", 100000000n],
	["万", 10000n],
] as const;

export function kanjiAmount(form: string): bigint | null {
	if (
		!/^[一二三四五六七八九十百千万億兆]+$/u.test(form) ||
		/[一二三四五六七八九]{2}/u.test(form)
	)
		return null;
	let total = 0n;
	let start = 0;
	for (const [unit, power] of scales) {
		const end = form.indexOf(unit, start);
		if (end < 0) continue;
		const group = printedNumber(form.slice(start, end));
		if (group === null) return null;
		total += BigInt(group) * power;
		start = end + 1;
	}
	if (start === form.length) return total;
	const tail = printedNumber(form.slice(start));
	return tail === null ? null : total + BigInt(tail);
}
