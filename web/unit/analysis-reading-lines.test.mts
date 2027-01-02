import assert from "node:assert/strict";
import test from "node:test";

test("keeps line positions while comparing distinct pairs of adjacent code points", async () => {
	const api = await import("../src/analysis/reading-lines.mts").catch(
		() => null,
	);
	assert(api);
	const raw = "　か\u3099 𠮷が𠮷\t\r\n\r雪\u2028霧\u2029港\n";
	const rows = api.readingLines(raw);
	assert.deepEqual(
		rows.map((r) => [r.line, raw.slice(r.start, r.end), r.form]),
		[
			[1, "　か\u3099 𠮷が𠮷\t", "が𠮷が𠮷"],
			[2, "", ""],
			[3, "雪", "雪"],
			[4, "霧", "霧"],
			[5, "港", "港"],
		],
	);
	const first = rows[0];
	assert(first);
	assert.equal(first.points.length, 4);
	assert.deepEqual([...first.pairs], ["が𠮷", "𠮷が"]);
	assert.deepEqual(api.readingLines(""), []);
	assert.equal(api.readingLines("\n".repeat(512)).length, 512);
	assert.throws(
		() => api.readingLines("\n".repeat(512).concat("x")),
		/512 lines/u,
	);
	assert.equal(api.readingLines("雪".repeat(21845).concat("x")).length, 1);
	assert.throws(() => api.readingLines("雪".repeat(21846)), /64 KiB/u);
});
