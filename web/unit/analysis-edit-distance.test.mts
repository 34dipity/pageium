import assert from "node:assert/strict";
import test from "node:test";

test("chooses complete spans with the fewest edits on either side", async () => {
	const api = await import("../src/analysis/edit-distance.mts").catch(
		() => null,
	);
	assert(api);
	const find = (s: string, q = "abcde", k = 1) =>
		api.closest(
			Array.from(s, (text, start) => ({ start, end: start + 1, text })),
			Array.from(q),
			k,
		);
	assert.deepEqual(find("!abcde?"), { start: 1, end: 6, edits: 0 });
	assert.deepEqual(find("acde"), { start: 0, end: 4, edits: 1 });
	assert.deepEqual(find("!abxcde"), { start: 1, end: 7, edits: 1 });
	assert.deepEqual(find("Abcde"), { start: 0, end: 5, edits: 1 });
	assert.deepEqual(find("abcdeabcde"), { start: 0, end: 5, edits: 0 });
	assert.deepEqual(find("bcdef"), { start: 0, end: 4, edits: 1 });
	assert.equal(find("abzyde"), undefined);
	assert.equal(
		api.closest([{ start: 0, end: 1, text: "abcd" }], Array.from("bc"), 1),
		undefined,
	);
	assert.equal(
		api.closest([{ start: 0, end: 1, text: "abcde" }], Array.from("def"), 1),
		undefined,
	);
});
