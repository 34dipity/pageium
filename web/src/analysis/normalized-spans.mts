import { fold } from "../page-text.mts";
import { aligned } from "./alignment.mts";
import { closest, type Unit } from "./edit-distance.mts";
import { InputError } from "./tool.mts";

function* spans(source: string, text: string): Generator<Unit> {
	let offset = 0;
	for (const { index, segment } of aligned(source)) {
		const width = fold(segment).length;
		if (!width) continue;
		yield {
			start: index,
			end: index + segment.length,
			text: text.slice(offset, offset + width),
		};
		offset += width;
	}
}
export function approximateQuery(query: string, edits: number, at?: number) {
	const points = Array.from(fold(query));
	if (points.length <= 2 * edits || points.length > 120) throw new InputError();
	const count = edits + 1;
	const boundary = (i: number) => Math.floor((i * points.length) / count);
	const parts = Array.from({ length: count }, (_, i) =>
		points.slice(boundary(i), boundary(i + 1)).join(""),
	);
	return (source: string) => {
		const text = fold(source);
		if (!parts.some((part) => text.includes(part))) return;
		return closest(spans(source, text), points, edits, at);
	};
}
