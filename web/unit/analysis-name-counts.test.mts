import assert from "node:assert/strict";
import { test } from "node:test";

test("counts ambiguous names by role before filtering and keeps books and pages distinct", async () => {
	const api = await import("../src/analysis/name-counts.mts").catch(() => null);
	assert(api);
	const counters = new api.NameCounts();
	const a = { book: "a", page: 1, text: "森", url: "u" };
	const b = { ...a, book: "b" };
	const person = {
		term: "森",
		role: "family" as const,
		kind: "person" as const,
		start: 0,
		end: 1,
		parts: [],
	};
	const place = { ...person, role: "general" as const, kind: "place" as const };
	for (const page of [a, a, { ...a, page: 2 }, b]) counters.add(page, person);
	counters.add(a, place);
	const rows = counters.ranked({ kind: "person" }, 2);
	assert.equal(rows.length, 1);
	const first = rows[0];
	assert(first);
	assert.equal(first.name, person);
	assert.deepEqual(
		[first.count, first.pages, first.books.size, first.interpretations],
		[4, 3, 2, 2],
	);
	assert.equal(counters.ranked({ role: "general" }, 1)[0]?.name, place);
	assert.equal(counters.ranked({ query: "森" }, 1).length, 2);
	assert.equal(counters.ranked({ query: "山" }, 1).length, 0);
	assert.equal(counters.ranked({}, 5).length, 0);
});
