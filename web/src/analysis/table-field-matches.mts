import { windowFields } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { matchFields } from "./field-matches.mts";
import { choice } from "./fields.mts";
import { prepareFields } from "./partial-fields.mts";
import { columnField, readColumn } from "./table-columns.mts";
import { tableScope } from "./table-rows.mts";
import { tool } from "./tool.mts";

export const tableFieldMatches = tool(
	"table_field_matches",
	"Compare fields with one to four gaps against complete entries in a column of the same book. Each □, 〓, or U+FFFD represents one nonspace grapheme. Select up to 512 target and 1,024 reference lines in ordered ranges starting at 1. Other pages supply matches by default. Use ignore_ascii for alignment spaces. Check all occurrences on the scans. Pass next as skip.",
	{
		book: tableScope.book,
		target: columnField(512),
		reference: columnField(1024),
		separator: tableScope.separator,
		source: tableScope.source,
		spaces: choice(["keep", "ignore_ascii"], "keep"),
		evidence: choice(["other_pages", "all"], "other_pages"),
		view: choice(["all", "unmatched", "single", "multiple"], "all"),
		...windowFields,
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		function select(role: "target" | "reference") {
			const data = readColumn(pages, a[role], a.separator, a.source);
			const { fields, summary } = prepareFields(data.rows, role, a.spaces);
			return { fields, summary: { pages: data.pages, ...summary } };
		}
		const target = select("target"),
			reference = select("reference");
		return {
			target: target.summary,
			reference: reference.summary,
			separator: a.separator,
			spaces: a.spaces,
			evidence: a.evidence,
			view: a.view,
			...matchFields(target.fields, reference.fields, a),
		};
	},
);
