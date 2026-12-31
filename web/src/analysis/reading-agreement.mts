import assert from "node:assert/strict";
import {
	type Alignment,
	alignedGaps,
	type Normalization,
	reading,
} from "./reading-anchors.mts";

export interface Recognition {
	engine: string;
	text: string;
}

interface Span {
	start: number;
	end: number;
}
interface Gap extends Span {
	support: (Span & { engine: string })[];
}

type Units = ReturnType<typeof reading>["units"];
function span(units: Units, i: number, end: number) {
	const left = units[i - 1],
		first = units[i],
		last = units[end - 1];
	assert(left && first && last);
	const start = i === end ? left.end : first.start;
	return { start, end: last.end };
}

function difference(
	a: Units,
	b: Units,
	g: ReturnType<typeof alignedGaps>["gaps"][number],
) {
	let { start: i, end: m, otherStart: j, otherEnd: n } = g;
	while (i < m && j < n && a[i]?.value === b[j]?.value) {
		i++;
		j++;
	}
	while (i < m && j < n && a[m - 1]?.value === b[n - 1]?.value) {
		m--;
		n--;
	}
	if ((i === m && j === n) || m - i > 12 || n - j > 60) return;
	const key = JSON.stringify([i, m, b.slice(j, n).map((u) => u.value)]);
	return { key, page: span(a, i, m), other: span(b, j, n) };
}

export function agreement(
	text: string,
	readings: Recognition[],
	normalization: Normalization = "NFC",
	alignment: Alignment = "strict",
) {
	const page = reading(text, normalization);
	const counts = new Map<string, Gap>();
	const engines = readings.map(({ engine, text }) => {
		const other = reading(text, normalization);
		const { gaps, ...measures } = alignedGaps(page, other, alignment);
		for (const g of gaps) {
			const d = difference(page.units, other.units, g);
			if (!d) continue;
			let row = counts.get(d.key);
			if (!row) {
				row = { ...d.page, support: [] };
				counts.set(d.key, row);
			}
			row.support.push({ engine, ...d.other });
		}
		return { engine, units: other.units.length, ...measures };
	});
	const required = Math.floor(readings.length / 2) + 1;
	const gaps = Array.from(counts.values())
		.filter((g) => g.support.length >= required)
		.sort((a, b) => a.start - b.start);
	return {
		normalization,
		alignment,
		units: page.units.length,
		required,
		engines,
		gaps,
	};
}
