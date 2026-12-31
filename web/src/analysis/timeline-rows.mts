import { printedNumber } from "./printed-number.mts";
import { timelineLabel } from "./timeline-label.mts";

function printedYear(line: string) {
	const hit =
		/^([0-9０-９〇零一二三四五六七八九]{4})(?:年|年?([(（])(?:明治?|大正?|昭和?|平成?|令和?)(元|[0-9０-９〇零一二三四五六七八九十]{1,3})年?([)）]))$/u.exec(
			line,
		);
	if (!hit) return null;
	const [, digits = "", open, era, close] = hit;
	if ((open === "(") !== (close === ")")) return null;
	if (era && era !== "元" && !printedNumber(era)) return null;
	return printedNumber(digits);
}

interface Heading {
	start: number;
	end: number;
	match: string;
}
const sectionTitle =
	/^(?:月日[ 　\t]+\S.{0,78}|[\p{Script=Han}ぁ-んァ-ヺー・、]{1,72}関係事項)$/u;
const lines = /([^\r\n\u2028\u2029]*)(?:\r\n?|[\n\u2028\u2029]|$)/gu;
export function* timelineRows(text: string) {
	let heading: Heading | undefined,
		section: Heading | undefined,
		year = 0;
	let first = false;
	for (const hit of text.matchAll(lines)) {
		const line = hit[1] ?? "";
		const start = hit.index,
			end = start + line.length;
		const y = printedYear(line);
		if (y && y >= 1000) {
			heading = { start, end, match: line };
			year = y;
			section = undefined;
			continue;
		}
		if (!heading) continue;
		if (sectionTitle.test(line)) {
			section = { start, end, match: line };
			first = true;
			continue;
		}
		if (section) {
			const label = /^(\S{1,7})[ 　\t]+\S/u.exec(line)?.[1];
			const date = label && timelineLabel(year, label);
			const prose =
				/^\p{Letter}/u.test(line) &&
				!/[年(（]|^[0-9０-９〇零一二三四五六七八九]{4}/u.test(line);
			const fragment = first && prose && /[。)）」]/u.test(line);
			first = false;
			if (label && date) {
				yield { start, end, heading, section, year, label, ...date };
				continue;
			}
			if (fragment) continue;
			if (prose) {
				section = undefined;
				continue;
			}
		}
		heading = undefined;
	}
}
