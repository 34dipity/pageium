import { AnalysisError } from "./problems.mts";
import { lines } from "./table-cells.mts";

export interface ReadingLine {
	line: number;
	start: number;
	end: number;
	form: string;
	points: string[];
	pairs: Set<string>;
}

export function readingLines(text: string) {
	if (Buffer.byteLength(text) > 65536) throw new AnalysisError("comparison");
	const rows: ReadingLine[] = [];
	for (const row of lines(text)) {
		if (row.start === text.length) break;
		if (row.line > 512) throw new AnalysisError("comparisonLines");
		const form = text
			.slice(row.start, row.end)
			.replace(/\s/gu, "")
			.normalize("NFC");
		const points = Array.from(form);
		const pairs = new Set(points.slice(1).map((c, i) => `${points[i]}${c}`));
		rows.push({ ...row, form, points, pairs });
	}
	return rows;
}
