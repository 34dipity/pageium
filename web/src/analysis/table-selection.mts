import type { Page } from "./corpus.mts";
import { pageReading } from "./pages.mts";
import type { ReadingSource } from "./reading-forms.mts";
import { fields, type Layout, lines } from "./table-cells.mts";
import { InputError } from "./tool.mts";

type Selection = Layout & {
	page: number;
	source: ReadingSource;
	lines: readonly number[];
	nextLines?: readonly number[];
	columns: readonly number[];
};

export function selectRows(pages: Page[], a: Selection) {
	function read(page: number, numbers: readonly number[]) {
		const { text, ...citation } = pageReading(
			pages,
			page,
			a.source === "original",
		);
		const wanted = new Set(numbers);
		const found = new Map<number, ReturnType<typeof fields>>();
		for (const row of lines(text)) {
			if (wanted.has(row.line))
				found.set(row.line, fields(text, row, [...a.columns], a));
			if (found.size === wanted.size) break;
		}
		const rows = numbers.map((n) => {
			const row = found.get(n);
			if (!row) throw new InputError();
			return { page, ...row };
		});
		return { citation, rows };
	}
	const selected = [read(a.page, a.lines)];
	if (a.nextLines) selected.push(read(a.page + 1, a.nextLines));
	return {
		pages: selected.map((s) => s.citation),
		rows: selected.flatMap((s) => s.rows),
	};
}
