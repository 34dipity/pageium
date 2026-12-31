import type { Page } from "./corpus.mts";
import type { Name } from "./name-parts.mts";
import { AnalysisError } from "./problems.mts";
export type Filter = Partial<Pick<Name, "kind" | "role">> & { query?: string };
export function matches(n: Name, f: Filter) {
	return (
		(!f.kind || n.kind === f.kind) &&
		(!f.role || n.role === f.role) &&
		(!f.query || n.term === f.query)
	);
}
export const key = (n: Name) => JSON.stringify([n.term, n.kind, n.role]);
export function reclassified(n: Name) {
	const second = n.parts[1];
	return (
		n.role === "full" &&
		!!second &&
		(second.subtype2 !== "人名" || second.subtype3 !== "名")
	);
}
interface Row {
	reclassified: number;
	name: Name;
	page: Page;
	anchor?: Name;
	last?: Page;
	count: number;
	pages: number;
	books: Set<string>;
	interpretations: number;
}
export class NameCounts {
	readonly #rows = new Map<string, Row>();
	readonly #counts = new Map<string, number>();
	add(page: Page, name: Name, anchor?: Name) {
		const k = key(name);
		let row = this.#rows.get(k);
		if (!row) {
			if (this.#rows.size >= 100000) throw new AnalysisError("scope");
			row = {
				name,
				page,
				anchor,
				count: 0,
				reclassified: 0,
				pages: 0,
				books: new Set(),
				interpretations: 0,
			};
			this.#rows.set(k, row);
			this.#counts.set(name.term, (this.#counts.get(name.term) ?? 0) + 1);
		}
		row.count++;
		if (reclassified(name)) row.reclassified++;
		if (row.last !== page) row.pages++;
		row.last = page;
		row.books.add(page.book);
	}
	ranked(filter: Filter, min: number) {
		const rows = [];
		for (const row of this.#rows.values()) {
			if (row.count < min || !matches(row.name, filter)) continue;
			row.interpretations = this.#counts.get(row.name.term) ?? 1;
			rows.push(row);
		}
		return rows.sort(
			(a, b) =>
				b.count - a.count || b.pages - a.pages || b.books.size - a.books.size,
		);
	}
}
