import {
	amount,
	type Comma,
	cellLimit,
	decimal,
	type Notation,
} from "./table-amounts.mts";

export const delimiters = {
	ideographic: "　",
	tab: "\t",
	space: " ",
	pipe: "|",
};
type Format = Notation & { comma: Comma };
export type Layout = Format & {
	separator: keyof typeof delimiters;
	columnFormats?: readonly Format[];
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
	layout: Format,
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

export function fieldSpans(
	text: string,
	row: Line,
	columns: number[],
	separator: Layout["separator"],
) {
	const wanted = new Set(columns);
	const found = new Map<
		number,
		{ column: number; start: number; end: number }
	>();
	const line = text.slice(row.start, row.end);
	let start = 0,
		count = 0;
	for (;;) {
		const at = line.indexOf(delimiters[separator], start);
		const end = at < 0 ? line.length : at;
		if (wanted.has(++count))
			found.set(count, {
				column: count,
				start: start + row.start,
				end: end + row.start,
			});
		if (at < 0) break;
		start = at + 1;
	}
	return { count, found };
}

export function fields(
	text: string,
	row: Line,
	columns: number[],
	layout: Layout,
) {
	const { count, found } = fieldSpans(text, row, columns, layout.separator);
	return {
		...row,
		count,
		cells: columns.map((c, i) => {
			const span = found.get(c);
			return span
				? cell(
						text,
						c,
						span.start,
						span.end,
						layout.columnFormats?.[i] ?? layout,
					)
				: absent(c);
		}),
	};
}
