import assert from "node:assert/strict";
import test from "node:test";
import { readingLines } from "../src/analysis/reading-lines.mts";

test("measures shared pairs and detects loss inside a line in either direction", async () => {
	const api = await import("../src/analysis/line-similarity.mts").catch(
		() => null,
	);
	assert(api);
	function line(s: string) {
		const row = readingLines(s)[0];
		assert(row);
		return row;
	}
	const short = line("𠮷田さんと海へ");
	const long = line("𠮷田さんと山を越えて舟で渡り海へ");
	for (const [a, b] of [
		[short, long],
		[long, short],
	] as const) {
		const match = api.similarity(a, b);
		assert.deepEqual(match, { shared: 5, inside: true, score: 90 });
	}
	assert.deepEqual(api.similarity(line("abcde"), line("abcdf")), {
		shared: 3,
		inside: false,
		score: 75,
	});
	assert.deepEqual(api.similarity(line("abcde"), line("abcdef")), {
		shared: 4,
		inside: false,
		score: 88,
	});
	assert.equal(api.similarity(line("aaaab"), line("aaaaa")), null);
	assert.equal(api.similarity(line("冬の夜空"), line("冬の夜空に")), null);
	assert.equal(api.similarity(line("aaaaab"), line("aaaab"))?.score, 100);
	assert.equal(api.similarity(line("aaaaab"), line("aaaab"))?.inside, true);
	assert.equal(
		api.similarity(line("𠮷井の町から"), line("𠮷井の町へ行く"))?.inside,
		false,
	);
});
