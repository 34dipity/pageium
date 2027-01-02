import assert from "node:assert/strict";
import test from "node:test";

test("counts Japanese text without losing offsets or choosing a tied length", async () => {
	const api = await import("../src/analysis/line-lengths.mts").catch(
		() => null,
	);
	assert(api);
	const text = "　か\u3099 𠮷、\t海\r\n\rカ\u2028山\u2029町\n";
	const { rows, estimate } = api.measure(text);
	assert.deepEqual(
		rows.map((r) => [r.line, text.slice(r.start, r.end), r.length, r.japanese]),
		[
			[1, "　か\u3099 𠮷、\t海", 4, 3],
			[2, "", 0, 0],
			[3, "カ", 1, 1],
			[4, "山", 1, 1],
			[5, "町", 1, 1],
		],
	);
	assert.equal(estimate, null);
	const samples = (sizes: number[]) =>
		api.measure(sizes.map((n) => "文".repeat(n)).join("\n")).estimate;
	const a = Array<number>(6).fill(14),
		b = Array<number>(6).fill(15);
	assert.equal(samples([...a, ...b]), null);
	assert.equal(samples([...a, ...a.slice(1)]), null);
	assert.deepEqual(samples([...a, ...b, 14, 19]), {
		usual: 14,
		support: 7,
		eligible: 14,
		near: 13,
	});
	assert.equal(samples([12, 12, 12, 12, 12, 16, 17, 18, 19, 20, 21, 22]), null);
	assert.equal(
		api.measure("abc".repeat(6).concat("\n").repeat(18)).estimate,
		null,
	);
});
