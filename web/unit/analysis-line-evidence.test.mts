import assert from "node:assert/strict";
import test from "node:test";

test("compares alternate joins using counts from other pages", async () => {
	const api = await import("../src/analysis/line-evidence.mts").catch(
		() => null,
	);
	assert(api);
	const { countLines } = await import("../src/analysis/line-pairs.mts");
	const text = "xx風\nyy花\n海辺\n\n風海風海風海風海\n風y";
	const local = new Map<string, number>(),
		all = new Map<string, number>();
	const rows = countLines(text, local);
	countLines(text, all);
	const links = (length = 2) => api.compareLines(rows, all, local, length);
	assert(links().every((r) => !r));
	countLines("風海\n風海\nyyyy", all);
	const hit = links()[0];
	assert(hit);
	assert.deepEqual(hit.near, { first: "y", pairs: 0, count: 4 });
	assert.deepEqual(hit.alternate, { first: "海", pairs: 2, count: 2 });
	assert.equal(hit.last, "風");
	assert.equal(hit.line, 1);
	assert.equal(hit.gain, Math.log2(17));
	assert(!links()[1]);
	assert(!links(3)[0]);
	countLines("風y\n風y", all);
	assert.equal(links()[0]?.gain, Math.log2(6.25 / 2.25));
	const short = countLines("x\ny\n海", new Map());
	assert(!api.compareLines(short, all, local, 1)[0]);
});
