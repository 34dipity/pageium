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
) {
	const row = target.map((point, i) => ({
		point,
		width: i + 1,
		cost: limit + 1,
		from: 0,
	}));
	let hit: Candidate | undefined;
	let active = 0;
	for (const { text, start, end } of units) {
		for (const cell of row) {
			if (cell.width > limit) break;
			if (cell.cost > cell.width) {
				cell.cost = cell.width;
				cell.from = start;
			}
		}
		active = Math.max(active, limit);
		let consumed = 0;
		for (const char of text) {
			let diagonal = consumed++,
				origin = start;
			let left = consumed,
				from = start;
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
