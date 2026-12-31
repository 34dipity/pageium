import { collect } from "./corpus.mts";
import { choice, optional } from "./fields.mts";
import { compareGroups, grouped } from "./group-totals.mts";
import { keyedRows } from "./keyed-rows.mts";
import { tableFormat } from "./table-rows.mts";
import { groupedTable } from "./table-sections.mts";
import { InputError, tool } from "./tool.mts";

export const tableGroups = tool(
	"table_groups",
	"Count rows by a trimmed key or sum valueColumn. Select up to 16 ordered ranges and 512 lines per table. A prefix must match exactly. Use compare to subtract a second table by key. Absent groups stay unknown by default. Inspect each row with table_entries.",
	{
		...groupedTable,
		compare: optional(groupedTable.table),
		view: choice(
			["all", "repeated", "unknown", "different", "unpaired"],
			"all",
		),
		absent: choice(["unknown", "zero"], "unknown"),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const left = grouped(keyedRows(pages, a));
		const right = a.compare
			? grouped(keyedRows(pages, a, a.compare))
			: undefined;
		const selected = compareGroups(left, right, a.absent === "zero").filter(
			(r) => {
				switch (a.view) {
					case "repeated":
						return (r.left?.count ?? 0) > 1 || (r.right?.count ?? 0) > 1;
					case "unknown":
						return right ? r.difference === null : r.left?.value === null;
					case "unpaired":
						return !r.left || !r.right;
					case "different":
						return r.difference !== null && r.difference !== "0";
					default:
						return true;
				}
			},
		);
		const end = a.skip + a.take;
		return {
			...tableFormat(a),
			absent: a.absent,
			table: left.summary,
			compare: right?.summary ?? null,
			total: selected.length,
			items: selected.slice(a.skip, end),
			next: end < selected.length ? end : null,
		};
	},
	(a) => {
		if (
			!a.compare &&
			(a.absent === "zero" || a.view === "unpaired" || a.view === "different")
		)
			throw new InputError();
	},
);
