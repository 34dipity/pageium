import { clusters } from "./pages.mts";

const width = 4;
export type Normalization = "NFC" | "NFKC";

export function reading(text: string, normalization: Normalization = "NFC") {
	const units = [];
	const positions = new Map<string, number>();
	const window: string[] = [];
	for (const { segment, index } of clusters.segment(text)) {
		if (!/[^\s\u200b]/u.test(segment)) continue;
		const value = segment.normalize(normalization);
		units.push({ start: index, end: index + segment.length, value });
		window.push(value);
		if (window.length < width) continue;
		const key = JSON.stringify(window);
		positions.set(key, positions.has(key) ? -1 : units.length - width);
		window.shift();
	}
	return { units, positions };
}

type Reading = ReturnType<typeof reading>;
function anchors(a: Reading, b: Reading) {
	const pairs = [];
	let high = -1;
	for (const [key, x] of a.positions) {
		if (x < 0) continue;
		const y = b.positions.get(key);
		if (y === undefined || y < 0) continue;
		pairs.push({ x, y, crossed: y < high });
		high = Math.max(high, y);
	}
	let low = b.units.length;
	for (const p of pairs.toReversed()) {
		if (p.y > low) p.crossed = true;
		low = Math.min(low, p.y);
	}
	return pairs;
}

export function alignedGaps(a: Reading, b: Reading) {
	const gaps = [];
	let matched = 0,
		crossed = 0,
		through = 0;
	let previous: ReturnType<typeof anchors>[number] | undefined;
	for (const p of anchors(a, b)) {
		if (p.crossed) {
			crossed++;
			previous = undefined;
			continue;
		}
		matched += p.x + width - Math.max(p.x, through);
		through = p.x + width;
		if (previous) {
			const start = previous.x + width,
				otherStart = previous.y + width;
			if (
				start <= p.x &&
				otherStart <= p.y &&
				(start !== p.x || otherStart !== p.y)
			)
				gaps.push({ start, end: p.x, otherStart, otherEnd: p.y });
		}
		previous = p;
	}
	return { matched, crossed, gaps };
}
