import { isRecord } from "../prepared-text.mts";
import type { Page } from "./corpus.mts";
import type { Field } from "./fields.mts";
import type { ReadingSource } from "./reading-forms.mts";
import type { Layout } from "./table-cells.mts";
import {
	position,
	rangeSchema,
	type Table,
	withinBudget,
} from "./table-sections.mts";
import { selectRows } from "./table-selection.mts";
import { InputError } from "./tool.mts";

type Column = { column: number; ranges: Table["ranges"] };

export function columnField(budget: 512 | 1024): Field<Column> {
	const properties = { column: position.schema, ranges: rangeSchema };
	return {
		schema: {
			type: "object",
			properties,
			required: Object.keys(properties),
			additionalProperties: false,
		},
		accepts: (value): value is Column =>
			isRecord(value) &&
			Object.keys(value).length === 2 &&
			Object.hasOwn(value, "column") &&
			position.accepts(value.column) &&
			Object.hasOwn(value, "ranges") &&
			withinBudget(value.ranges, budget),
	};
}

export type ColumnRow = { page: number; line: number; column: number } & (
	| { issue: "missing" | "long"; text: null }
	| { issue: null; text: string; start: number; end: number }
);

export function readColumn(
	pages: Page[],
	{ column, ranges }: Column,
	separator: Layout["separator"],
	source: ReadingSource,
) {
	const grouped = new Map<number, number[]>();
	for (const { page, first, last } of ranges) {
		const lines = grouped.get(page) ?? [];
		for (let i = first; i <= last; i++) lines.push(i);
		grouped.set(page, lines);
	}
	const citations = [];
	const rows: ColumnRow[] = [];
	for (const [page, lines] of grouped) {
		const selected = selectRows(pages, {
			page,
			lines,
			columns: [column],
			source,
			separator,
			comma: "standard",
		});
		citations.push(...selected.pages);
		for (const { line, cells } of selected.rows) {
			const cell = cells[0];
			if (!cell) throw new InputError();
			const { start, end, text } = cell;
			const at = { page, line, column };
			if (text === null || start === null || end === null)
				rows.push({
					...at,
					issue: start === null ? "missing" : "long",
					text: null,
				});
			else rows.push({ ...at, issue: null, start, end, text });
		}
	}
	return { pages: citations, rows };
}
