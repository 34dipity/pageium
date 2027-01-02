import { measure } from "./line-lengths.mts";

function spaces(line: string, offset: number) {
	const pattern =
		/[、。][\t \u3000]+(?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}「『])/gu;
	return Array.from(line.matchAll(pattern), (match) => ({
		start: offset + match.index + 1,
		end: offset + match.index + match[0].length,
	}));
}

export function lineGaps(text: string, minShortfall: number) {
	const { rows, estimate } = measure(text);
	if (!estimate) return [];
	const { usual } = estimate;
	const result = [];
	for (const [i, row] of rows.entries()) {
		const { line, start, end, length, japanese } = row;
		const shortfall = usual - length;
		if (shortfall < minShortfall || length < 3 || japanese * 2 < length)
			continue;
		const neighbor = [rows[i - 1], rows[i + 1]].find(
			(v) => v?.prose && Math.abs(v.length - usual) <= 2,
		);
		if (!neighbor) continue;
		const matches = spaces(text.slice(start, end), start);
		if (!matches.length) continue;
		const next = rows[i + 1];
		const beforeQuote =
			next !== undefined &&
			text.slice(start, end).trimEnd().endsWith("、") &&
			/^[「『]/u.test(text.slice(next.start, next.end).trimStart());
		result.push({
			line,
			start,
			end,
			length,
			shortfall,
			...estimate,
			neighbor: neighbor.line,
			spaces: matches,
			beforeQuote,
		});
	}
	return result;
}
