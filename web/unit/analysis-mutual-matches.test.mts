import assert from "node:assert/strict";
import test from "node:test";

test("requires distinct common lines and a clear lead from both directions", async () => {
	const api = await import("../src/analysis/mutual-matches.mts").catch(
		() => null,
	);
	assert(api);
	const a = "雲が山を越える朝。",
		b = "風はもうやんだ。",
		x = "abcde",
		y = "abcdf";
	const run = (page: string[], reading: string[]) =>
		api.compareLines(page.join("\n"), reading.join("\n"));
	const matched = run([a, b, x], [y, b, a]);
	assert.equal(matched.sharedLines, 2);
	assert.deepEqual(
		matched.matches.map(({ page, reading, score, runnerUp }) => [
			page.line,
			reading.line,
			score,
			runnerUp,
		]),
		[[3, 1, 75, 0]],
	);
	for (const [p, r] of [
		[
			[a, a, x],
			[a, a, y],
		],
		[
			[a, "短い", x],
			[a, "短い", y],
		],
		[
			[a, b, x, x],
			[a, b, y],
		],
		[
			[a, b, x],
			[y, b, a, y],
		],
		[
			[a, b, x],
			[a, b, x, y],
		],
		[
			[a, b, x],
			[a, b, y, "abcdg"],
		],
		[
			[a, b, "灯台まで歩いた。"],
			[a, b, "海岸を歩いた。"],
		],
	] as const) {
		assert.equal(run([...p], [...r]).matches.length, 0);
		assert.equal(run([...r], [...p]).matches.length, 0);
	}
});
