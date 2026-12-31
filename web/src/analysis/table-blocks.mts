import { isRecord } from "../prepared-text.mts";
import { windowFields } from "./catalog.mts";
import { type Field, integer } from "./fields.mts";
import { layout } from "./table-rows.mts";
import {
	position,
	rangeFields,
	rangeLimit,
	withinBudget,
} from "./table-sections.mts";
import { InputError } from "./tool.mts";
export type Block = {
	page: number;
	first: number;
	last: number;
	firstColumn?: number;
};
const properties = { ...rangeFields, firstColumn: position.schema };
export const ranges: Field<Block[]> = {
	schema: {
		type: "array",
		minItems: 1,
		maxItems: rangeLimit,
		items: {
			type: "object",
			properties,
			required: Object.keys(rangeFields),
			additionalProperties: false,
		},
	},
	accepts: (v): v is Block[] => {
		if (!Array.isArray(v) || !v.length || v.length > rangeLimit) return false;
		const lines = [];
		for (const item of v) {
			if (
				!isRecord(item) ||
				Object.keys(item).some((k) => !Object.hasOwn(properties, k)) ||
				!Object.keys(rangeFields).every((k) => Object.hasOwn(item, k)) ||
				(Object.hasOwn(item, "firstColumn") &&
					!position.accepts(item.firstColumn))
			)
				return false;
			const { page, first, last } = item;
			lines.push({ page, first, last });
		}
		return withinBudget(lines);
	},
};
export const width = integer(1, 128);
export const positions: Field<number[]> = {
	schema: {
		type: "array",
		minItems: 1,
		maxItems: 128,
		uniqueItems: true,
		items: position.schema,
	},
	accepts: (v): v is number[] =>
		Array.isArray(v) &&
		width.accepts(v.length) &&
		Array.from(v).every(position.accepts) &&
		new Set(v).size === v.length,
};
const { book, source, separator, comma } = layout;
export const blockScope = {
	book,
	source,
	separator,
	comma,
	ranges,
	...windowFields,
};
export function rowCount(ranges: Block[], size: number, lastColumn: number) {
	let rows = 0;
	for (const r of ranges) {
		if (!position.accepts((r.firstColumn ?? 1) - 1 + lastColumn))
			throw new InputError();
		rows += r.last - r.first + 1;
	}
	if (size * rows > 32768) throw new InputError();
	return rows;
}
