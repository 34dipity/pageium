import { clusters } from "./pages.mts";
import type { ColumnRow } from "./table-columns.mts";

type Role = "target" | "reference";
type Spaces = "keep" | "ignore_ascii";
type Cell = Omit<Extract<ColumnRow, { issue: null }>, "issue">;
export type PreparedField = { cell: Cell; units: (string | null)[] };
const marker = /[□〓\uFFFD]/u;

function interpret(text: string, role: Role, spaces: Spaces) {
	if (/[\p{Cs}\p{Cc}]/u.test(text.replaceAll("\t", ""))) return "invalid";
	const value = text.trim();
	if (!value) return "blank";
	if (/^[-−－]$/u.test(value)) return "dash";
	const units = [];
	let gaps = 0,
		decorated = false,
		known = false;
	for (const { segment: s } of clusters.segment(value)) {
		if (s === " " && spaces === "ignore_ascii") continue;
		if (
			/^[\s\p{M}\p{Default_Ignorable_Code_Point}]/u.test(s) &&
			!/^\s$/u.test(s)
		)
			return "invalid";
		if (marker.test(s)) {
			decorated ||= s.length !== 1;
			gaps++;
			units.push(null);
		} else {
			known ||= !!s.trim();
			units.push(s.normalize("NFC"));
		}
	}
	if (role === "reference") return gaps ? "marked" : units;
	if (!gaps) return "complete";
	if (gaps > 4 || decorated) return "markers";
	return known ? units : "noAnchor";
}

export function prepareFields(rows: ColumnRow[], role: Role, spaces: Spaces) {
	const skipped: Record<string, number> = {};
	const fields: PreparedField[] = [];
	function skip(reason: string) {
		skipped[reason] = (skipped[reason] ?? 0) + 1;
	}
	for (const row of rows) {
		if (row.issue !== null) {
			skip(row.issue);
			continue;
		}
		const { issue, ...cell } = row;
		const units = interpret(cell.text, role, spaces);
		if (typeof units === "string") skip(units);
		else fields.push({ cell, units });
	}
	return {
		fields,
		summary: { selected: rows.length, eligible: fields.length, skipped },
	};
}
