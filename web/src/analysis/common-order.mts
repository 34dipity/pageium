import assert from "node:assert/strict";

function ranks(values: number[]) {
	const ends: number[] = [];
	const index = values.map((value) => {
		let lo = 0,
			hi = ends.length;
		while (lo < hi) {
			const mid = (lo + hi) >>> 1;
			const end = ends[mid];
			assert(end !== undefined);
			if (end < value) lo = mid + 1;
			else hi = mid;
		}
		ends[lo] = value;
		return lo;
	});
	return { index, length: ends.length };
}

export function commonOrder(positions: number[]) {
	const { index, length } = ranks(positions);
	const back = ranks(positions.toReversed().map((y) => -y)).index.reverse();
	const unique = new Map<number, number | null>();
	for (const [i, rank] of index.entries()) {
		const suffix = back[i],
			position = positions[i];
		assert(suffix !== undefined && position !== undefined);
		if (rank + 1 + suffix === length)
			unique.set(rank, unique.has(rank) ? null : position);
	}
	return new Set([...unique.values()].filter((v) => v !== null));
}
