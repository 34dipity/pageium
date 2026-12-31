import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("finds repeated phrases in a reading with exact citations", async () => {
	const id = "7".repeat(64);
	const unit = "本 ・",
		before = "巻",
		after = "末";
	const value = `${before}${unit.repeat(4)}本${after}`;
	const pages = [value, "abc".repeat(4), "12".repeat(5), "白金".repeat(4)];
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "sample", folder: "" }],
		text: async () => ({ pages, originals: { 1: "見本".repeat(4) } }),
	};
	const result = await execute(
		"phrase_runs",
		{ take: 1 },
		source,
		new AbortController().signal,
	);
	assert(result.ok, result.text);
	const data = JSON.parse(result.text);
	assert.deepEqual(
		[data.pages, data.books, data.total, data.next],
		[2, 1, 2, 1],
	);
	const [a] = data.items;
	assert.deepEqual(
		[a.start, a.unitEnd, a.end, a.period, a.copies, a.remainder],
		[1, 4, 14, 3, 4, 1],
	);
	assert.deepEqual(
		[a.before, a.after, a.unit, a.match],
		[before, after, unit, value.slice(1, -1)],
	);
	assert.equal(a.source, "current");
	assert.deepEqual(data.longest, a);
});
