import { editSteps } from "./edit-steps.mts";
import { clusters } from "./pages.mts";

function units(text: string) {
	const stops: number[] = [];
	const parts: string[] = [];
	for (const { segment, index } of clusters.segment(text)) {
		parts.push(segment);
		stops.push(index);
	}
	return { parts, offset: (i: number) => stops[i] ?? text.length };
}

export interface EditRange {
	originalStart: number;
	originalEnd: number;
	start: number;
	end: number;
	coarse: boolean;
}

export function editRanges(original: string, text: string): EditRange[] {
	if (original === text) return [];
	const a = units(original),
		b = units(text);
	let from = 0,
		n = a.parts.length,
		m = b.parts.length;
	while (from < n && from < m && a.parts[from] === b.parts[from]) from++;
	while (n > from && m > from && a.parts[n - 1] === b.parts[m - 1]) {
		n--;
		m--;
	}
	const steps = editSteps(a.parts.slice(from, n), b.parts.slice(from, m));
	if (!steps)
		return [
			{
				originalStart: a.offset(from),
				originalEnd: a.offset(n),
				start: b.offset(from),
				end: b.offset(m),
				coarse: true,
			},
		];
	const ranges: EditRange[] = [];
	for (const step of steps) {
		const x = from + step.x,
			y = from + step.y;
		const originalStart = a.offset(x),
			start = b.offset(y);
		const originalEnd = a.offset(x + Number(step.deletion)),
			end = b.offset(y + Number(!step.deletion));
		const last = ranges.at(-1);
		if (last?.originalEnd === originalStart && last.end === start) {
			last.originalEnd = originalEnd;
			last.end = end;
		} else
			ranges.push({ originalStart, originalEnd, start, end, coarse: false });
	}
	return ranges;
}
