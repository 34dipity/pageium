import type { ReadingLine } from "./reading-lines.mts";

function differsInside(a: string[], b: string[]) {
	if (a.length >= b.length || a[0] !== b[0] || a.at(-1) !== b.at(-1))
		return false;
	let start = 0;
	while (start < a.length && a[start] === b[start]) start++;
	for (let i = start; i < a.length; i++) {
		if (a[i] !== b[i + b.length - a.length]) return false;
	}
	return true;
}

export function similarity(a: ReadingLine, b: ReadingLine) {
	if (a.points.length < 5 || b.points.length < 5) return null;
	const [few, many] =
		a.pairs.size <= b.pairs.size ? [a.pairs, b.pairs] : [b.pairs, a.pairs];
	let shared = 0;
	for (const pair of few) if (many.has(pair)) shared++;
	if (shared < 2) return null;
	const overlap = Math.floor((200 * shared) / (few.size + many.size));
	const inside =
		differsInside(a.points, b.points) || differsInside(b.points, a.points);
	return { shared, inside, score: inside ? Math.max(90, overlap) : overlap };
}
