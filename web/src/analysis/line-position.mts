import { fold } from "../page-text.mts";
import { aligned } from "./alignment.mts";

export type Position = "spacedStart" | "unspacedStart" | "inline";

function* starts(text: string) {
	let indent = true,
		offset = 0;
	for (const { index, segment } of aligned(text)) {
		const start = offset;
		offset += fold(segment).length;
		if (/^[\r\n\u2028\u2029]+$/u.test(segment)) {
			indent = true;
			continue;
		}
		if (!indent || /^[\t\p{Zs}]+$/u.test(segment)) continue;
		indent = false;
		const spaced = /[\t\p{Zs}]/u.test(text.charAt(index + segment.length));
		yield { start, end: offset, spaced };
	}
}

export function linePosition(text: string) {
	const lines = starts(text);
	let line: ReturnType<typeof lines.next> | undefined;
	return function advanceTo(at: number): Position {
		line ??= lines.next();
		while (!line.done && line.value.end <= at) line = lines.next();
		if (line.done || line.value.start > at) return "inline";
		return line.value.spaced ? "spacedStart" : "unspacedStart";
	};
}
