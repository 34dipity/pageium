import assert from "node:assert/strict";
import { commonOrder } from "./common-order.mts";
import { clusters } from "./pages.mts";

const width = 4;
export type Alignment = "strict" | "longest";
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

export function alignedGaps(
	a: Reading,
	b: Reading,
	alignment: Alignment = "strict",
) {
	const { pairs, counts } = ordered(a, b, alignment);
	const rank =
		alignment === "longest" && counts.crossed
			? new Map(
					pairs
						.map((p) => p.y)
						.sort((a, b) => a - b)
						.map((y, i) => [y, i]),
				)
			: null;
	const gaps = [];
	let matched = 0,
		through = 0;
	let previous: ReturnType<typeof anchors>[number] | undefined;
	for (const p of pairs) {
		if (p.crossed) {
			previous = undefined;
			continue;
		}
		matched += p.x + width - Math.max(p.x, through);
		through = p.x + width;
		if (
			previous &&
			(!rank || rank.get(p.y) === (rank.get(previous.y) ?? -2) + 1)
		) {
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
	return { matched, ...counts, gaps };
}

function ordered(a: Reading, b: Reading, alignment: Alignment) {
	const pairs = anchors(a, b);
	const crossed = pairs.filter((p) => p.crossed).length;
	if (alignment === "strict") return { pairs, counts: { crossed } };
	const keep = commonOrder(pairs.map((p) => p.y));
	const recovered = pairs.filter((p) => p.crossed && keep.has(p.y)).length;
	return {
		pairs: pairs.map((p) => ({ ...p, crossed: !keep.has(p.y) })),
		counts: { crossed, recovered },
	};
}

function uncovered(
	{ units }: Reading,
	pairs: ReturnType<typeof anchors>,
	axis: "x" | "y",
) {
	const gaps = [];
	let from = 0;
	function gap(to: number) {
		if (to <= from) return;
		const first = units[from],
			last = units[to - 1];
		assert(first && last);
		const position =
			from === 0
				? to === units.length
					? "whole"
					: "start"
				: to === units.length
					? "end"
					: "middle";
		return { start: first.start, end: last.end, units: to - from, position };
	}
	for (const p of pairs) {
		if (p.crossed) continue;
		const at = p[axis],
			missing = gap(at);
		if (missing) gaps.push(missing);

		from = at + width;
	}
	const tail = gap(units.length);
	if (tail) gaps.push(tail);
	const matched = units.length - gaps.reduce((n, g) => n + g.units, 0);
	return { units: units.length, matched, gaps };
}
export function coverage(
	a: Reading,
	b: Reading,
	alignment: Alignment = "strict",
) {
	const { pairs, counts } = ordered(a, b, alignment);
	return {
		page: uncovered(a, pairs, "x"),
		reading: uncovered(b, pairs, "y"),
		...counts,
	};
}
