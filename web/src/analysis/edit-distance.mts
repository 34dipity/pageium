export interface Unit {
	start: number;
	end: number;
	text: string;
}
export interface Candidate {
	start: number;
	end: number;
	edits: number;
}
export function closest(
	units: Iterable<Unit>,
	target: readonly string[],
	limit: number,
	at?: number,
) {
	const row = target.map((point, i) => ({
		point,
		width: i + 1,
		cost: limit + 1,
		from: 0,
	}));
	let hit: Candidate | undefined;
	let active = 0,
		consumed = limit + 1,
		first = 0;
	for (const { text, start, end } of units) {
		if (at === undefined || start <= at) {
			first = start;
			consumed = 0;
			for (const cell of row) {
				if (cell.width > limit) break;
				if (cell.cost > cell.width) {
					cell.cost = cell.width;
					cell.from = start;
				}
			}
			active = Math.max(active, limit);
		} else if (!active && consumed > limit) break;
		for (const char of text) {
			let diagonal = consumed++,
				origin = first;
			let left = consumed,
				from = first;
			const last = active + 1;
			active = 0;
			for (const cell of row) {
				if (cell.width > last) break;
				const change = diagonal + Number(char !== cell.point),
					insert = cell.cost + 1,
					drop = left + 1;
				left = Math.min(change, insert, drop);
				from = Math.min(
					change === left ? origin : Infinity,
					insert === left ? cell.from : Infinity,
					drop === left ? from : Infinity,
				);
				diagonal = cell.cost;
				origin = cell.from;
				cell.cost = left;
				cell.from = from;
				if (left <= limit) active = cell.width;
			}
		}
		if (at !== undefined && end <= at) continue;
		const last = row.at(-1);
		if (!last || last.cost > limit) continue;
		if (
			!hit ||
			last.cost < hit.edits ||
			(last.cost === hit.edits && last.from <= hit.start)
		) {
			hit = { start: last.from, end, edits: last.cost };
			if (!hit.edits) break;
		}
	}
	return hit;
}
