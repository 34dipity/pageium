import { fold } from "../page-text.mts";
import { AnalysisError } from "./problems.mts";

export interface Line {
	start: number;
	end: number;
	length: number;
	first: string;
	last: string;
}
export type Counts = Map<string, number>;

function add(counts: Counts, key: string) {
	counts.set(key, (counts.get(key) ?? 0) + 1);
	if (counts.size > 1_000_000) throw new AnalysisError("scope");
}

export function countLines(text: string, counts: Counts) {
	if (text.length > 1_000_000) throw new AnalysisError("scope");
	const lines: Line[] = [];
	let start = 0;
	const read = (end: number) => {
		if (lines.length === 8192) throw new AnalysisError("scope");
		let first = "",
			last = "",
			length = 0;
		for (const c of fold(text.slice(start, end)).replace(/[0-9]/gu, "0")) {
			add(counts, c);
			if (last) add(counts, last + c);
			else first = c;
			last = c;
			length++;
		}
		lines.push({ start, end, length, first, last });
	};
	for (const match of text.matchAll(/\r\n|[\n\r\u2028\u2029]/gu)) {
		read(match.index);
		start = match.index + match[0].length;
	}
	if (start < text.length) read(text.length);
	return lines;
}
