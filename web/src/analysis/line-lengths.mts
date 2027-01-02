import { AnalysisError } from "./problems.mts";
import { lines } from "./table-cells.mts";

function estimateLength(counts: Map<number, number>, eligible: number) {
	if (eligible < 12) return null;
	const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
	if (!first || first[1] === second?.[1]) return null;
	const [usual, support] = first;
	if (usual < 12 || usual > 80 || support < 5 || support * 4 < eligible)
		return null;
	const near =
		support + (counts.get(usual - 1) ?? 0) + (counts.get(usual + 1) ?? 0);
	return near * 2 < eligible ? null : { usual, support, eligible, near };
}

export function measure(text: string) {
	if (text.length > 1_000_000) throw new AnalysisError("scope");
	const counts = new Map<number, number>();
	const rows = [];
	let eligible = 0;
	for (const row of lines(text)) {
		if (row.start === text.length) break;
		if (row.line > 8192) throw new AnalysisError("scope");
		let length = 0,
			japanese = 0;
		for (const point of text.slice(row.start, row.end)) {
			if (/[\s\p{Mark}]/u.test(point)) continue;
			length++;
			if (/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u.test(point)) japanese++;
		}
		const prose = japanese * 5 >= length * 3 && length > 0;
		rows.push({ ...row, length, japanese, prose });
		if (length >= 11 && prose) {
			counts.set(length, (counts.get(length) ?? 0) + 1);
			eligible++;
		}
	}
	return { rows, estimate: estimateLength(counts, eligible) };
}
