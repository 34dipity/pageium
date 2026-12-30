import { clusters } from "./pages.mts";

export function* aligned(text: string, exact = false) {
	const normalized = exact ? text : text.normalize("NFKC");
	if (text === normalized) {
		yield* clusters.segment(text);
		return;
	}
	const parts = clusters.segment(normalized)[Symbol.iterator]();
	let index = 0,
		raw = 0,
		printed = 0;
	for (const item of clusters.segment(text)) {
		raw += item.segment.normalize("NFKD").length;
		while (printed < raw) {
			const part = parts.next();
			if (part.done) throw new Error("Unaligned text");
			printed += part.value.segment.normalize("NFD").length;
		}
		if (raw === printed) {
			const end = item.index + item.segment.length;
			yield { index, segment: text.slice(index, end) };
			index = end;
		}
	}
}

export function sourceSpan(
	text: string,
	hit: { start: number; end: number },
	project: (part: string) => string,
) {
	let offset = 0,
		start: number | undefined;
	for (const { segment, index } of aligned(text)) {
		offset += project(segment).length;
		if (offset > hit.start) start ??= index;
		if (offset >= hit.end && start !== undefined)
			return { start, end: index + segment.length };
	}
	return null;
}
