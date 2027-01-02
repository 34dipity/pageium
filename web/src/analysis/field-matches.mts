import type { PreparedField } from "./partial-fields.mts";

type MatchOptions = {
	view: "all" | "unmatched" | "single" | "multiple";
	evidence: "other_pages" | "all";
	skip: number;
	take: number;
};

type Entry = PreparedField & { form: string };
function byLength(fields: PreparedField[]) {
	const grouped = new Map<number, Entry[]>();
	for (const field of fields) {
		const size = field.units.length;
		const group = grouped.get(size) ?? [];
		group.push({ ...field, form: JSON.stringify(field.units) });
		grouped.set(size, group);
	}
	return grouped;
}

export function matchFields(
	targets: PreparedField[],
	reference: PreparedField[],
	{ view, evidence, skip, take }: MatchOptions,
) {
	const groups = byLength(reference);
	const counts = { unmatched: 0, single: 0, multiple: 0 };
	const items = [];
	const end = skip + take;
	let total = 0;
	for (const { cell: target, units } of targets) {
		const group = groups.get(units.length) ?? [];
		const matches = group.filter(
			({ cell, units: word }) =>
				(evidence === "all" || cell.page !== target.page) &&
				units.every((u, i) => (u === null ? !!word[i]?.trim() : word[i] === u)),
		);
		const occurrences = matches.length;
		const kind =
			occurrences === 0
				? "unmatched"
				: occurrences === 1
					? "single"
					: "multiple";
		counts[kind]++;
		if (view !== "all" && view !== kind) continue;
		const start = total;
		total += Math.max(1, occurrences);
		if (start >= end || total <= skip) continue;
		const forms = new Set(matches.map((m) => m.form)).size;
		for (let i = Math.max(start, skip); i < Math.min(total, end); i++) {
			const match = matches[i - start]?.cell ?? null;
			items.push({ target, match, occurrences, forms });
		}
	}
	return { counts, items, total, next: total > end ? end : null };
}
