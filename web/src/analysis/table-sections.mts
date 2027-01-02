import { isRecord } from "../prepared-text.mts";
import { windowFields } from "./catalog.mts";
import { type Field, integer } from "./fields.mts";
import { cellLimit } from "./table-amounts.mts";
import { layout, tableScope } from "./table-rows.mts";

type Range = { page: number; first: number; last: number };
export interface Table {
	ranges: Range[];
	keyColumn: number;
	valueColumn?: number;
	prefix?: string;
}

export const position = integer(1, 32000001);
export const rangeFields = {
	page: layout.page.schema,
	first: position.schema,
	last: position.schema,
};
function validRange(r: unknown): r is Range {
	return (
		isRecord(r) &&
		Object.keys(r).length === 3 &&
		Object.keys(rangeFields).every((k) => Object.hasOwn(r, k)) &&
		layout.page.accepts(r.page) &&
		position.accepts(r.first) &&
		position.accepts(r.last) &&
		r.last >= r.first
	);
}

export const rangeLimit = 16;
export function withinBudget(
	list: unknown,
	limit: 512 | 1024 = 512,
): list is Range[] {
	if (!Array.isArray(list) || list.length === 0 || list.length > rangeLimit)
		return false;
	let page = 0,
		line = 0,
		rows = 0;
	for (const r of list) {
		if (!validRange(r) || r.page < page || (r.page === page && r.first <= line))
			return false;
		page = r.page;
		line = r.last;
		rows += r.last - r.first + 1;
	}
	return rows <= limit;
}

export const label: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: cellLimit,
		pattern: "\\S",
	},
	accepts: (s): s is string =>
		typeof s === "string" &&
		s.length > 0 &&
		s.length <= cellLimit &&
		s === s.trim() &&
		!/[\r\n\u2028\u2029\p{Cs}]/u.test(s),
};
export const rangeSchema = {
	type: "array",
	minItems: 1,
	maxItems: rangeLimit,
	items: {
		type: "object",
		properties: rangeFields,
		required: Object.keys(rangeFields),
		additionalProperties: false,
	},
};
const properties = {
	ranges: rangeSchema,
	keyColumn: position.schema,
	valueColumn: position.schema,
	prefix: label.schema,
};
const table: Field<Table> = {
	schema: {
		type: "object",
		properties,
		required: ["ranges", "keyColumn"],
		additionalProperties: false,
	},
	accepts: (v): v is Table =>
		isRecord(v) &&
		Object.keys(v).every((k) => Object.hasOwn(properties, k)) &&
		Object.hasOwn(v, "keyColumn") &&
		position.accepts(v.keyColumn) &&
		(v.valueColumn === undefined ||
			(position.accepts(v.valueColumn) && v.valueColumn !== v.keyColumn)) &&
		(v.prefix === undefined || label.accepts(v.prefix)) &&
		Object.hasOwn(v, "ranges") &&
		withinBudget(v.ranges),
};
export const groupedTable = {
	...tableScope,
	table,
	...windowFields,
};
