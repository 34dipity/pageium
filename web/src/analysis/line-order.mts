import type { Comparison } from "./line-evidence.mts";
import type { Line } from "./line-pairs.mts";

type Links = (Comparison | null)[];
function span(lines: Line[], links: Links, start: number, size: number) {
	const first = lines[start],
		last = lines[start + size - 1];
	if (!first || !last) return null;
	let score = 0,
		compared = 0;
	const wins = new Set<string>(),
		examples: Comparison[] = [];
	for (let i = 0; i < size - 2; i++) {
		const link = links[start + i];
		if (!link) continue;
		compared++;
		score += link.gain;
		if (link.gain <= 2 || !link.alternate.pairs) continue;
		wins.add(link.last + link.alternate.first);
		const best = examples[i % 2];
		if (!best || best.gain < link.gain) examples[i % 2] = link;
	}
	if (
		compared < Math.floor((size - 2) * 0.8) ||
		wins.size < 3 ||
		!examples[0] ||
		!examples[1]
	)
		return null;
	return {
		start: first.start,
		end: last.end,
		firstLine: start + 1,
		lastLine: start + size,
		compared,
		score: Math.round(score * 1000) / 1000,
		examples,
	};
}

export function strongest(lines: Line[], links: Links) {
	let best: ReturnType<typeof span> = null;
	for (let i = 0; i + 12 <= lines.length; i++) {
		for (const n of [12, 18, 24]) {
			const hit = span(lines, links, i, n);
			if (hit && (!best || hit.score > best.score)) best = hit;
		}
	}
	return best;
}
