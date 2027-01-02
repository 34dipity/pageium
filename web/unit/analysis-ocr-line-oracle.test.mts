import assert from "node:assert/strict";
import test from "node:test";
import { compareLines } from "../src/analysis/mutual-matches.mts";

test("agrees with a direct search for each competing match", async () => {
	function score(a: string, b: string) {
		if (a === b || Math.min(a.length, b.length) < 5) return 0;
		function pairs(s: string) {
			return [
				...new Set(
					Array.from({ length: s.length - 1 }, (_, i) => s.slice(i, i + 2)),
				),
			];
		}
		const p = pairs(a),
			q = pairs(b);
		const common = p.filter((s) => q.includes(s)).length;
		if (common < 2) return 0;
		const overlap = Math.floor((200 * common) / (p.length + q.length));
		const [s, l] = a.length < b.length ? [a, b] : [b, a];
		if (s.length < l.length) {
			for (let i = 1; i < s.length; i++)
				if (l.startsWith(s.slice(0, i)) && l.endsWith(s.slice(i)))
					return Math.max(90, overlap);
		}
		return overlap;
	}
	const pool = [
		"abcde",
		"abcdef",
		"abcdg",
		"abcdf",
		"abdef",
		"abcde",
		"abdce",
		"ab12345cde",
		"abcdeg",
		"abcdeff",
		"abbaab",
		"abbbbaab",
		"ababaab",
		"ababab",
		"abab",
	];
	const shared = ["shared header", "second shared line"];
	const cases = new Set<number>();
	for (let i = 0; i < pool.length; i++) {
		for (let j = 0; j < pool.length; j++) {
			const select = (k: number) => pool.concat(pool).slice(k, k + 3);
			const a = select(i),
				b = select(j).reverse();
			const result = compareLines(
				[...shared, ...a].join("\n"),
				[...shared, ...b].join("\n"),
			);
			const actual = result.matches.map((r) => [
				r.page.line,
				r.reading.line,
				r.score,
				r.runnerUp,
			]);
			const expected = [];
			const value = (x: string, y: string) =>
				b.includes(x) || a.includes(y) ? 0 : score(x, y);
			for (const [u, x] of a.entries())
				for (const [v, y] of b.entries()) {
					const best = value(x, y);
					const others = [
						...a.filter((_, k) => k !== u).map((s) => value(s, y)),
						...b.filter((_, k) => k !== v).map((s) => value(x, s)),
					];
					const next = Math.max(...others);
					if (best >= 60 && best - next >= 10)
						expected.push([u + 3, v + 3, best, next]);
				}
			assert.deepEqual(actual, expected);
			cases.add(expected.length);
		}
	}
	assert(cases.has(0) && cases.has(1) && cases.has(2));
});
