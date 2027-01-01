import type { Page } from "./corpus.mts";
import { eraLabel } from "./era-label.mts";
import { lines } from "./table-cells.mts";

type Label = { page: Page; line: number; start: number; match: string };
type Year = { era: string; year: number; label: Label };
type Month = { month: number; label: Label };
export const kinds = [
	"printed",
	"carried",
	"missing",
	"invalid",
	"backward",
] as const;

export function* eraRows(pages: Page[]) {
	let year: Year | undefined;
	let previous: Month | undefined;
	let last: Page | undefined;
	for (const page of pages) {
		if (!last || last.book !== page.book || last.page + 1 !== page.page) {
			year = undefined;
			previous = undefined;
		}
		last = page;
		for (const { line, start, end } of lines(page.text)) {
			if (start === page.text.length && start > 0) break;
			const match = /^(\S{1,9})　[ 　\t]*\S/u.exec(
				page.text.slice(start, end),
			)?.[1];
			const date = match && eraLabel(match);
			if (!match || !date) {
				year = undefined;
				previous = undefined;
				continue;
			}
			const label = { page, line, start, match };
			const { era, month } = date;
			let kind: (typeof kinds)[number];
			if (date.year === 0 || (month !== null && (month < 1 || month > 12)))
				kind = "invalid";
			else if (era && date.year) {
				year = { era, year: date.year, label };
				kind = "printed";
			} else if (!year) kind = "missing";
			else if (previous && month !== null && month < previous.month)
				kind = "backward";
			else kind = "carried";
			const known = kind === "printed" || kind === "carried" ? year : undefined;
			yield {
				label,
				end,
				kind,
				month,
				era: era ?? known?.era ?? null,
				year: date.year ?? known?.year ?? null,
				yearLabel: known?.label ?? null,
				previous: kind === "backward" ? (previous?.label ?? null) : null,
			};
			if (!known) year = undefined;
			previous = known && month !== null ? { month, label } : undefined;
		}
	}
}
