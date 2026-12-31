import type { Entries } from "./keyed-rows.mts";
import { decimal } from "./table-amounts.mts";

type Row = Entries["rows"][number];
type Total = { count: number; units: bigint; unreadable: number };
type Tally = Total & { first: { page: number; line: number } };

function amount(sum: Total) {
	return sum.unreadable ? null : decimal(sum.units);
}
function report(tally: Tally | undefined) {
	if (!tally) return null;
	const { count, unreadable, first } = tally;
	return { count, unreadable, first, value: amount(tally) };
}
function tally(row: Row): Tally {
	return {
		count: 0,
		units: 0n,
		unreadable: 0,
		first: { page: row.page, line: row.line },
	};
}
function add(t: Total, r: Row) {
	t.count++;
	if (r.units === null) t.unreadable++;
	else t.units += r.units;
}

export function grouped({ rows, pages }: Entries) {
	const keys = new Map<string, Tally>();
	let omitted = 0;
	const all = { count: 0, units: 0n, unreadable: 0 };
	for (const row of rows) {
		add(all, row);
		if (row.key === null) {
			omitted++;
			continue;
		}
		const t = keys.get(row.key) ?? tally(row);
		add(t, row);
		keys.set(row.key, t);
	}
	return {
		keys,
		summary: {
			pages,
			rows: all.count,
			groups: keys.size,
			omitted,
			unreadable: all.unreadable,
			value: amount(all),
		},
	};
}
type Result = ReturnType<typeof grouped>;
function measured(t: Tally | undefined, fill: boolean) {
	if (!t) return fill ? 0n : null;
	return t.unreadable ? null : t.units;
}
export function compareGroups(
	left: Result,
	right: Result | undefined,
	zero: boolean,
) {
	const keys = new Set([...left.keys.keys(), ...(right?.keys.keys() ?? [])]);
	return Array.from(keys, (key) => {
		const a = left.keys.get(key),
			b = right?.keys.get(key);
		const l = measured(a, zero && left.summary.omitted === 0);
		const r = measured(b, zero && right?.summary.omitted === 0);
		const difference =
			right && l !== null && r !== null ? decimal(l - r) : null;
		return { key, left: report(a), right: report(b), difference };
	});
}
