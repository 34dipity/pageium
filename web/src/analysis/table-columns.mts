import { isRecord } from "../prepared-text.mts";
import type { Field } from "./fields.mts";
import {
	position,
	rangeSchema,
	type Table,
	withinBudget,
} from "./table-sections.mts";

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
