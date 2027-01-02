import assert from "node:assert/strict";
import test from "node:test";
import { lineGaps } from "../src/analysis/line-gaps.mts";

test("matches direct counts across changes in type size and page layout", () => {
	let found = 0,
		skipped = 0;
	for (const size of [11, 12, 20, 80, 81]) {
		for (const copies of [4, 5, 7, 11, 13]) {
			for (const others of [0, 3, 5, 8]) {
				const lengths = [
					...Array<number>(copies).fill(size),
					...Array<number>(others).fill(size + 1),
					11,
					14,
					16,
					18,
					21,
				];
				const body = lengths.map((n) => "雪".repeat(n));
				const text = ["𠮷。 庭の花", ...body].join("\u2029");
				const support = (n: number) => lengths.filter((v) => v === n).length;
				const counts = lengths.map(support);
				const top = Math.max(...counts);
				const modes = new Set(lengths.filter((v) => support(v) === top));
				const [usual] = modes;
				assert(usual);
				const near = lengths.filter(
					(n) => n >= usual - 1 && n <= usual + 1,
				).length;
				const expected =
					modes.size === 1 &&
					usual >= 12 &&
					usual <= 80 &&
					lengths.length >= 12 &&
					top >= 5 &&
					top / lengths.length >= 0.25 &&
					near / lengths.length >= 0.5;
				const hits = lineGaps(text, 4);
				assert.equal(hits.length, Number(expected));
				const [hit] = hits;
				if (hit) {
					found++;
					assert.deepEqual(
						[
							hit.line,
							hit.length,
							hit.usual,
							hit.shortfall,
							hit.support,
							hit.eligible,
							hit.near,
							hit.neighbor,
						],
						[1, 5, usual, usual - 5, top, lengths.length, near, 2],
					);
				} else skipped++;
			}
		}
	}
	assert(found > 0 && skipped > 0);
});
