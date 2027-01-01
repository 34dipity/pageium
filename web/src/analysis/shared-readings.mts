import { checkSelection } from "./corpus.mts";
import { questions } from "./questions.mts";
import type { Source } from "./tool.mts";

export function sharedReadings(source: Source): Source {
	let catalog: ReturnType<Source["books"]> | undefined;
	const readings = new Map<string, ReturnType<Source["text"]>>();
	let pages = 0,
		units = 0;
	async function read(id: string, signal: AbortSignal) {
		const data = await source.text(id, signal);
		if (data) {
			pages += data.pages.length;
			for (const [i, text] of data.pages.entries()) {
				units += text.length + (data.originals?.[i + 1]?.length ?? 0);
			}
			checkSelection(readings.size, pages, units);
		}
		return data;
	}
	return {
		base: source.base,
		question: questions(),
		async books(signal) {
			signal.throwIfAborted();
			catalog ??= source.books(signal);
			return catalog;
		},
		async text(id, signal) {
			signal.throwIfAborted();
			const cached = readings.get(id);
			if (cached) return cached;
			checkSelection(readings.size + 1, pages, units);
			const reading = read(id, signal);
			readings.set(id, reading);
			return reading;
		},
	};
}
