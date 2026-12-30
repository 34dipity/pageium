import assert from "node:assert/strict";
import { test } from "node:test";

test("traces short gaps and omissions between anchors to intact printed characters", async () => {
	const api = await import("../src/analysis/between.mts").catch(() => null);
	assert(api);
	const find = (text: string, gap = 1) =>
		Array.from(api.between(text, "海", "岸", gap));
	const text = "海 岸、海の岸、海か\u3099岸、海二字岸、海𠮷岸。";
	const rows = find(text);
	assert.deepEqual(
		rows.map((r) => text.slice(r.start, r.end)),
		[" ", "の", "か\u3099", "𠮷"],
	);
	assert.deepEqual(
		rows.map((r) => r.form),
		["", "の", "が", "𠮷"],
	);
	assert.equal(find(text, 0).length, 1);
	assert.equal([...api.between("㍻の海", "成", "海", 2)].length, 0);
	assert.equal([...api.between("㍻の海", "平成", "海", 2)].length, 1);
	assert.equal([...api.between("海の岸岸", "海", "岸", 4)].length, 1);
});
