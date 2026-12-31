import { isBookId } from "../api.ts";
import { fold } from "../page-text.mts";

export interface Field<T> {
	schema: Record<string, unknown>;
	accepts: (value: unknown) => value is T;
}

export function integer(
	minimum: number,
	maximum: number,
	fallback?: number,
): Field<number> {
	return {
		schema: { type: "integer", minimum, maximum, default: fallback },
		accepts: (n): n is number =>
			typeof n === "number" &&
			Number.isSafeInteger(n) &&
			n >= minimum &&
			n <= maximum,
	};
}

export function choice<const T extends string>(
	values: readonly T[],
	fallback?: NoInfer<T>,
): Field<T> {
	return {
		schema: { type: "string", enum: values, default: fallback },
		accepts: (value): value is T => values.some((v) => v === value),
	};
}

export function optional<T>(field: Field<T>): Field<T | undefined> {
	return {
		schema: field.schema,
		accepts: (v): v is T | undefined => v === undefined || field.accepts(v),
	};
}

export const query: Field<string> = {
	schema: { type: "string", minLength: 1, maxLength: 120, pattern: "\\S" },
	accepts: (v): v is string =>
		typeof v === "string" &&
		v.length <= 240 &&
		Array.from(v).length <= 120 &&
		!!fold(v) &&
		!/\p{Cs}/u.test(v),
};
export const book: Field<string> = {
	schema: { type: "string", pattern: "^[a-f0-9]{64}$" },
	accepts: isBookId,
};
export const bookLimit = 256;
export const books: Field<string[]> = {
	schema: {
		type: "array",
		items: book.schema,
		uniqueItems: true,
		minItems: 1,
		maxItems: bookLimit,
	},
	accepts: (v): v is string[] =>
		Array.isArray(v) &&
		v.length > 0 &&
		v.length <= bookLimit &&
		v.every(isBookId) &&
		new Set(v).size === v.length,
};
