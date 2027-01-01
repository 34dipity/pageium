import assert from "node:assert/strict";
import test from "node:test";
import { approximateQuery } from "../src/analysis/normalized-spans.mts";

function distance(a: string, b: string) {
	let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (const x of a) {
		const costs = [(previous[0] ?? 0) + 1];
		for (let j = 0; j < b.length; j++) {
			costs.push(
				Math.min(
					(previous[j] ?? Infinity) + Number(x !== b[j]),
					(previous[j + 1] ?? Infinity) + 1,
					(costs[j] ?? Infinity) + 1,
				),
			);
		}
		previous = costs;
	}
	return previous[b.length] ?? Infinity;
}
function exhaustive(query: string, text: string, limit: number, at?: number) {
	let best: { start: number; end: number; edits: number } | undefined;
	for (let start = 0; start < text.length; start++) {
		for (let end = text.length; end > start; end--) {
			if (at !== undefined && (start > at || end <= at)) continue;
			const edits = distance(query, text.slice(start, end).normalize("NFKC"));
			if (edits < (best?.edits ?? limit + 1)) best = { start, end, edits };
		}
	}
	return best;
}
function words(chars: string, length: number): string[] {
	if (!length) return [""];
	return words(chars, length - 1).flatMap((prefix) =>
		Array.from(chars, (c) => prefix + c),
	);
}
test("agrees with exhaustive enumeration of source boundaries and edit counts", () => {
	assert.deepEqual(approximateQuery("秋の空", 1)("秋の風。"), {
		start: 0,
		end: 3,
		edits: 1,
	});
	const pages = [0, 1, 2, 3, 4].flatMap((n) => words("afﬀ", n));
	let comparisons = 0;
	for (const limit of [1, 2, 3]) {
		for (const query of words("af", limit * 2 + 1)) {
			const find = approximateQuery(query, limit);
			for (const text of pages) {
				assert.deepEqual(
					find(text),
					exhaustive(query, text, limit),
					JSON.stringify({ text, query, limit }),
				);
				comparisons++;
			}
		}
	}
	assert.equal(comparisons, 20328);
});

test("requires the selected position before choosing among repeated passages", () => {
	const search = approximateQuery("秋の空", 1, 5);
	assert.deepEqual(search("秋の空。秋の風"), { start: 4, end: 7, edits: 1 });
	assert.deepEqual(approximateQuery("春の朝", 1, 0)("春の朝"), {
		start: 0,
		end: 3,
		edits: 0,
	});
	assert.equal(approximateQuery("春の朝", 1, 3)("春の朝"), undefined);
	assert.equal(approximateQuery("秋の空", 1, 0)(" 秋の空"), undefined);
	assert.deepEqual(approximateQuery("秋の空", 1, 2)("秋\n の空"), {
		start: 0,
		end: 5,
		edits: 0,
	});
	let checked = 0;
	for (const text of words("afﬀ", 4))
		for (const at of [0, 1, 2, 3, 4]) {
			for (const query of words("af", 5)) {
				const find = approximateQuery(query, 2, at);
				assert.deepEqual(
					find(text),
					exhaustive(query, text, 2, at),
					JSON.stringify({ query, text, at }),
				);
				checked++;
			}
		}
	assert.equal(checked, 12960);
});
