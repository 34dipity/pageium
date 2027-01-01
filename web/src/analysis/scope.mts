import { windowFields } from "./catalog.mts";
import { collect, type Page } from "./corpus.mts";
import { books, integer, optional } from "./fields.mts";
import {
	type Args,
	InputError,
	type Shape,
	type Source,
	tool,
	valid,
} from "./tool.mts";

const scope = {
	books: optional(books),
	from: integer(1, 100000, 1),
	through: integer(1, 100000, 100000),
	...windowFields,
};
function checkedScope(range: Record<string, unknown>) {
	if (!valid(scope, range) || range.from > range.through)
		throw new InputError();
	return range;
}
export function onPages<S extends Shape, T extends object>(
	name: string,
	description: string,
	fields: S,
	run: (pages: Page[], args: Args<S & typeof scope>, source: Source) => T,
	check?: (args: Args<S & typeof scope>) => void,
) {
	return tool(
		name,
		description,
		{ ...fields, ...scope },
		async (args, source, signal) => {
			const range = checkedScope(args);
			const { pages, coverage } = await collect(source, range.books, signal);
			const selected = pages.filter(
				({ page }) => page >= range.from && page <= range.through,
			);
			return {
				...(await run(selected, args, source)),
				coverage: { ...coverage, selected: selected.length },
			};
		},
		(args) => {
			checkedScope(args);
			check?.(args);
		},
	);
}
