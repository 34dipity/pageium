import { isRecord } from "../prepared-text.mts";
import type { Field } from "./fields.mts";
import type { Library } from "./library.mts";
import type { questions } from "./questions.mts";

export class InputError extends Error {}
export type Source = Pick<Library, "base" | "books" | "text"> & {
	question?: ReturnType<typeof questions>;
};
export type Shape = Record<string, Field<unknown>>;
export type Args<S extends Shape> = {
	[K in keyof S]: S[K] extends Field<infer T> ? T : never;
};

export function valid<S extends Shape>(
	shape: S,
	input: Record<string, unknown>,
): input is Args<S> {
	return Object.entries(shape).every(([key, field]) =>
		field.accepts(input[key]),
	);
}

export function tool<S extends Shape, T>(
	name: string,
	description: string,
	shape: S,
	invoke: (args: Args<S>, source: Source, signal: AbortSignal) => Promise<T>,
	check?: (args: Args<S>) => void,
) {
	const fields = Object.entries(shape);
	const properties = Object.fromEntries(
		fields.map(([key, f]) => [key, f.schema]),
	);
	const required = fields
		.filter(([, f]) => !f.accepts(f.schema.default))
		.map(([k]) => k);
	const inputSchema = {
		type: "object",
		properties,
		required,
		additionalProperties: false,
	};
	const annotations = {
		readOnlyHint: true,
		destructiveHint: false,
		openWorldHint: false,
	};
	function prepare(input: unknown) {
		if (
			!isRecord(input) ||
			Object.keys(input).some((k) => !Object.hasOwn(shape, k))
		)
			throw new InputError();
		const values: Record<string, unknown> = Object.fromEntries(
			fields.map(([k, f]) => [
				k,
				Object.hasOwn(input, k) ? input[k] : f.schema.default,
			]),
		);
		if (!valid(shape, values)) throw new InputError();
		check?.(values);
		return async (source: Source, signal: AbortSignal) => {
			signal.throwIfAborted();
			return invoke(values, source, signal);
		};
	}
	return {
		info: { name, description, inputSchema, annotations },
		prepare,
		async run(input: unknown, source: Source, signal: AbortSignal) {
			return prepare(input)(source, signal);
		},
	};
}
