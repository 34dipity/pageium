import { clusters } from "./pages.mts";
import { usesUnitOffsets } from "./reading-contexts.mts";

type Lengths<T> = Map<number, Map<string, T>>;
export function indexPhrases<T>(phrases: Iterable<readonly [string, T]>) {
	const pairs = new Map<string, Lengths<T>>();
	for (const [text, value] of phrases) {
		const prefix = text.slice(0, 2);
		const lengths = pairs.get(prefix) ?? new Map<number, Map<string, T>>();
		const group = lengths.get(text.length) ?? new Map<string, T>();
		group.set(text, value);
		lengths.set(text.length, group);
		pairs.set(prefix, lengths);
	}
	return pairs;
}
export function* literalHits<T>(
	text: string,
	pairs: ReadonlyMap<string, Lengths<T>>,
) {
	if (!pairs.size) return;
	const parts = usesUnitOffsets(text) ? undefined : clusters.segment(text);
	for (let at = 0; at < text.length - 1; at++) {
		const lengths = pairs.get(text.slice(at, at + 2));
		if (!lengths) continue;
		for (const [size, group] of lengths) {
			const end = at + size;
			if (end > text.length) continue;
			const value = group.get(text.slice(at, end));
			if (value === undefined) continue;
			if (
				parts &&
				(parts.containing(at)?.index !== at ||
					(end < text.length && parts.containing(end)?.index !== end))
			)
				continue;
			yield { at, value };
		}
	}
}
