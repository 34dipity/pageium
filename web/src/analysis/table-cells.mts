import {
	amount,
	type Comma,
	cellLimit,
	decimal,
	type Notation,
} from "./table-amounts.mts";

const delimiters = { ideographic: "　", tab: "\t", space: " ", pipe: "|" };
export type Layout = Notation & {
	separator: keyof typeof delimiters;
	comma: Comma;
};
type Line = { line: number; start: number; end: number };

export function* lines(text: string) {
	let start = 0,
		line = 1;
	for (const m of text.matchAll(/\r\n|[\r\n\u2028\u2029]/gu)) {
		yield { line: line++, start, end: m.index };
		start = m.index + m[0].length;
	}
	yield { line, start, end: text.length };
}
function cell(
	source: string,
	column: number,
	start: number,
	end: number,
	layout: Layout,
) {
	const text = end - start > cellLimit ? null : source.slice(start, end);
	const form = text?.trim();
	const units = form ? amount(form, layout.comma, layout) : null;
	const kind =
		text === null
			? "long"
			: !form
				? "blank"
				: /^[-−－]$/u.test(form)
					? "dash"
					: units === null
						? "invalid"
						: "number";
	return { column, start, end, text, kind, units };
}
function absent(column: number) {
	return {
		column,
		start: null,
		end: null,
		text: null,
		kind: "missing",
		units: null,
	};
}
export type Cell = ReturnType<typeof cell> | ReturnType<typeof absent>;
export function display({ units, ...rest }: Cell) {
	return { ...rest, value: units === null ? null : decimal(units) };
}

export function fields(
	text: string,
	row: Line,
	columns: number[],
	layout: Layout,
) {
	const wanted = new Set(columns);
	const found = new Map<number, Cell>();
	const line = text.slice(row.start, row.end);
	let start = 0,
		count = 0;
	for (;;) {
		const at = line.indexOf(delimiters[layout.separator], start);
		const end = at < 0 ? line.length : at;
		if (wanted.has(++count))
			found.set(
				count,
				cell(text, count, start + row.start, end + row.start, layout),
			);
		if (at < 0) break;
		start = at + 1;
	}
	return {
		...row,
		count,
		cells: columns.map((c) => found.get(c) ?? absent(c)),
	};
}
