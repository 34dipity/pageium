import { fold } from "../page-text.mts";
import { aligned } from "./alignment.mts";
import { InputError } from "./tool.mts";
export function* between(
	text: string,
	before: string,
	after: string,
	max: number,
) {
	const left = fold(before),
		right = fold(after);
	if (!left || !right) throw new InputError();
	const normalized = fold(text);
	if (!normalized.includes(left) || !normalized.includes(right)) return;
	const starts = new Map<number, number>(),
		ends = new Map<number, number>();
	let offset = 0;
	for (const { index, segment } of aligned(text)) {
		const step = fold(segment).length;
		if (!step) continue;
		starts.set(offset, index);
		offset += step;
		ends.set(offset, index + segment.length);
	}
	for (
		let i = normalized.indexOf(left);
		i !== -1;
		i = normalized.indexOf(left, i + 1)
	) {
		if (!starts.has(i)) continue;
		const j = i + left.length,
			start = ends.get(j);
		if (start === undefined) continue;
		let k = j;
		for (let count = 0; count <= max; count++) {
			const end = starts.get(k);
			if (end === undefined) break;
			if (ends.has(k + right.length) && normalized.startsWith(right, k)) {
				yield { start, end, form: normalized.slice(j, k) };
				break;
			}
			do {
				k++;
			} while (!ends.has(k) && k < normalized.length);
		}
	}
}
