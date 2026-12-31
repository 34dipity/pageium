import type { Page } from "./corpus.mts";
import { pageReading } from "./pages.mts";
import type { ReadingSource } from "./reading-forms.mts";
import type { Block } from "./table-blocks.mts";
import { fields, type Layout, lines } from "./table-cells.mts";
import { InputError } from "./tool.mts";

export function readBlock(
	pages: Page[],
	layout: Layout,
	source: ReadingSource,
	ranges: Block[],
	columns: number[],
) {
	const groups = new Map<number, Map<number, number[]>>();
	for (const { page, first, last, firstColumn = 1 } of ranges) {
		const selection = groups.get(page) ?? new Map<number, number[]>();
		const positions = columns.map((i) => i + firstColumn - 1);
		for (let line = first; line <= last; line++) selection.set(line, positions);
		groups.set(page, selection);
	}
	const selected = Array.from(groups, ([page, wanted]) => {
		const { text, ...citation } = pageReading(
			pages,
			page,
			source === "original",
		);
		const rows = [];
		for (const line of lines(text)) {
			const positions = wanted.get(line.line);
			if (!positions) continue;
			rows.push({ page, ...fields(text, line, positions, layout) });
			if (rows.length === wanted.size) break;
		}
		if (rows.length !== wanted.size) throw new InputError();
		return { citation, rows };
	});
	return {
		pages: selected.map((s) => s.citation),
		rows: selected.flatMap((s) => s.rows),
	};
}
export type BlockRows = ReturnType<typeof readBlock>["rows"];
