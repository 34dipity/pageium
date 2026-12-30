export function cover(words: readonly string[], terms: readonly string[]) {
	const wanted = new Map(terms.map((term, i) => [term, i]));
	const positions = terms.map(() => -1);
	let best: number[] | undefined,
		length = Infinity;
	for (const [i, word] of words.entries()) {
		const slot = wanted.get(word);
		if (slot === undefined) continue;
		positions[slot] = i;
		const first = Math.min(...positions);
		if (first < 0) continue;
		const span = i - first + 1;
		if (span >= length) continue;
		best = positions.slice();
		length = span;
		if (span === terms.length) break;
	}
	return best;
}
