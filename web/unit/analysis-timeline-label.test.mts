import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps incomplete timeline labels separate from valid dates", async () => {
	const api = await import("../src/analysis/timeline-label.mts").catch(
		() => null,
	);
	assert(api);
	const read = (label: string, year = 2000) => api.timelineLabel(year, label);
	assert.deepEqual(read("２・二十九"), {
		kind: "day",
		month: 2,
		day: 29,
		throughMonth: null,
	});
	assert.equal(read("二・二九", 1900)?.kind, "invalid");
	assert.equal(read("2・29", 2024)?.kind, "day");
	assert.equal(read("２・２９", 2023)?.kind, "invalid");
	assert.deepEqual(read("４～十"), {
		kind: "range",
		month: 4,
		day: null,
		throughMonth: 10,
	});
	assert.deepEqual(read("十・"), {
		kind: "month",
		month: 10,
		day: null,
		throughMonth: null,
	});
	assert.deepEqual(read("十二・□"), {
		kind: "unclear",
		month: 12,
		day: null,
		throughMonth: null,
	});
	assert.deepEqual(read("異・四"), {
		kind: "unclear",
		month: null,
		day: 4,
		throughMonth: null,
	});
	for (const label of ["・", "□・□", "・１", "〓・十"])
		assert.equal(read(label)?.kind, "unclear", label);
	for (const label of ["0・", "４・三一", "3・0", "10～9", "13・1", "1～13"])
		assert.equal(read(label)?.kind, "invalid", label);
	for (const label of [
		"",
		"1",
		"意・見",
		"一一十・1",
		"8・10・1",
		"1～",
		"5.15",
		"4・1　",
	])
		assert.equal(read(label), null, label);
});
