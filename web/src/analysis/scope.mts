import { windowFields } from "./catalog.mts";
import { collect, type Page } from "./corpus.mts";
import { books, integer, optional } from "./fields.mts";
import { type Args, InputError, type Shape, tool, valid } from "./tool.mts";

const scope = {
	books: optional(books),
	from: integer(1, 100000, 1),
	through: integer(1, 100000, 100000),
	...windowFields,
};
export function onPages<S extends Shape, T extends object>(
	name: string,
	description: string,
	fields: S,
	run: (pages: Page[], args: Args<S & typeof scope>) => T,
) {
	return tool(
		name,
		description,
		{ ...fields, ...scope },
		async (args, source, signal) => {
			const range: Record<string, unknown> = args;
			if (!valid(scope, range) || range.from > range.through)
				throw new InputError();
			const { pages, coverage } = await collect(source, range.books, signal);
			const selected = pages.filter(
				({ page }) => page >= range.from && page <= range.through,
			);
			return {
				...(await run(selected, args)),
				coverage: { ...coverage, selected: selected.length },
			};
		},
	);
}
