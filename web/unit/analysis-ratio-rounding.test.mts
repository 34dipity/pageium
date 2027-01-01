import assert from "node:assert/strict";
import { test } from "node:test";
import * as amounts from "../src/analysis/table-amounts.mts";

test("bounds each signed quotient and rounds exact halves away from zero", () => {
	assert("roundedRatio" in amounts);
	const { amount, decimal, roundedRatio } = amounts;
	const unit = 10n ** 38n;
	const abs = (x: bigint) => (x < 0n ? -x : x);
	for (let n = -23n; n <= 23n; n++)
		for (let d = -19n; d <= 19n; d++)
			for (const scale of [1, 100, 10000])
				for (const places of [0, 1, 2, 38]) {
					const exact = n * BigInt(scale) * unit;
					const step = 10n ** BigInt(38 - places);
					for (const mode of ["nearest", "truncate"] as const) {
						const result = roundedRatio(n, d, scale, places, mode);
						if (!d) {
							assert.equal(result, null);
							continue;
						}
						assert(result !== null);
						assert.equal(result % step, 0n);
						assert(result === 0n || result < 0n === n * d < 0n);
						const product = result * d;
						const error = abs(product - exact);
						const limit = abs(d) * step;
						if (mode === "nearest") {
							assert(error * 2n <= limit);
							if (error * 2n === limit) assert(abs(product) > abs(exact));
						} else {
							assert(error < limit);
							assert(abs(product) <= abs(exact));
						}
					}
				}
	const read = (s: string) => amount(s, "standard");
	const huge = "9".repeat(40);
	const tiny = `0.${"0".repeat(37)}1`;
	const calculate = (a: string, b: string, k: number, p: number) => {
		const r = roundedRatio(read(a), read(b), k, p, "nearest");
		return r === null ? null : decimal(r);
	};
	assert.equal(calculate(huge, tiny, 10000, 38), `${huge}${"0".repeat(42)}`);
	assert.equal(calculate(tiny, "-2", 1, 38), `-${tiny}`);
	assert.equal(calculate("1.005", "1", 1, 2), "1.01");
	assert.equal(calculate("-2.675", "-1", 1, 2), "2.68");
	assert.equal(calculate("-1", "8", 100, 0), "-13");
	assert.equal(calculate("1", "-8", 100, 0), "-13");
	assert.equal(calculate("0", "-2", 1, 1), "0");
	assert.equal(
		calculate("0.49999999999999999999999999999999999999", "1", 1, 0),
		"0",
	);
	assert.equal(
		calculate("0.50000000000000000000000000000000000001", "1", 1, 0),
		"1",
	);
	assert.equal(calculate("1", "?", 100, 1), null);
});
