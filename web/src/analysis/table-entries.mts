import { collect } from "./corpus.mts";
import { choice, optional } from "./fields.mts";
import { entry, keyedRows } from "./keyed-rows.mts";
import { tableFormat } from "./table-rows.mts";
import { groupedTable, label } from "./table-sections.mts";
import { InputError, tool } from "./tool.mts";

export const tableEntries = tool(
	"table_entries",
	"Trace rows from table_groups in reading order. Pass one table and its key to inspect each contributing line. Set issue to key for unusable keys or value for unreadable amounts. Use next as skip.",
	{
		...groupedTable,
		key: optional(label),
		issue: choice(["all", "key", "value"], "all"),
	},
	async (a, source, signal) => {
		const data = await collect(source, [a.book], signal);
		const { pages, rows } = keyedRows(data.pages, a);
		const selected = rows.filter(
			(r) =>
				(!a.key || r.key === a.key) &&
				(a.issue === "all" ||
					(a.issue === "key" ? r.key === null : r.units === null)),
		);
		const end = a.skip + a.take;
		return {
			pages,
			...tableFormat(a),
			total: selected.length,
			items: selected.slice(a.skip, end).map(entry),
			next: end < selected.length ? end : null,
		};
	},
	(a) => {
		if (
			(a.issue === "key" && a.key) ||
			(a.issue === "value" && !a.table.valueColumn)
		)
			throw new InputError();
	},
);
