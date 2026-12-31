import { clusters } from "./pages.mts";

export const maxPeriod = 32;

function* positions(text: string) {
	yield* clusters.segment(text);
	yield { segment: "", index: text.length };
}

export function* phrasePeriods(text: string, minPeriod: number, min: number) {
	const previous: { segment: string; index: number }[] = [];
	const states = Array.from({ length: maxPeriod }, (_, i) => ({
		period: maxPeriod - i,
		matched: 0,
		start: 0,
		unitEnd: 0,
	}));
	let column = 0;
	for (const { segment, index } of positions(text)) {
		const boundary = !segment || /[\r\n\u2028\u2029]/u.test(segment);
		for (const state of states) {
			const { period, matched, start, unitEnd } = state;
			if (period > column) continue;
			const prior = previous[(column - period) % maxPeriod];
			if (!boundary && prior?.segment === segment) {
				if (!matched) {
					state.start = prior.index;
					state.unitEnd = index;
				}
				state.matched++;
				continue;
			}
			if (!matched) continue;
			state.matched = 0;
			if (period < minPeriod || matched < (min - 1) * period) continue;
			if (
				states.some(
					({ period: d, matched: n }) =>
						d < period && period % d === 0 && n >= period - d,
				)
			)
				continue;
			yield {
				start,
				unitEnd,
				end: index,
				period,
				copies: 1 + Math.floor(matched / period),
				remainder: matched % period,
			};
		}
		if (boundary) column = 0;
		else previous[column++ % maxPeriod] = { segment, index };
	}
}
