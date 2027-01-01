import assert from "node:assert/strict";
import { test } from "node:test";

test("runs keep grapheme boundaries and count adjacent identical characters", async () => {
	const api = await import("../src/analysis/character-runs.mts").catch(
		() => null,
	);
	assert(api);
	const { characterRuns } = api;
	const text = "漢8１・。\r\n02○ー 人人人山山山がががが🏳️\u200d🌈🏳️\u200d🌈";
	function check(kind: "mixed" | "repeated", min: number, characters?: string) {
		return Array.from(
			characterRuns(text, { kind, min, characters }),
			({ start, end, length }) => [text.slice(start, end), length],
		);
	}
	assert.deepEqual(check("mixed", 4), [
		["8１・。", 4],
		["02○ー", 4],
	]);
	assert.deepEqual(check("repeated", 2), [
		["人人人", 3],
		["山山山", 3],
		["がが", 2],
		["🏳️\u200d🌈🏳️\u200d🌈", 2],
	]);
	assert.deepEqual(check("mixed", 3, "人山"), [["人人人山山山", 6]]);
	assert.deepEqual(check("repeated", 2, "山がが"), [
		["山山山", 3],
		["がが", 2],
	]);
	assert.deepEqual(check("mixed", 5), []);
});

test("the completed scan counts every grapheme on the selected page", async () => {
	const { characterRuns } = await import("../src/analysis/character-runs.mts");
	const pattern = { kind: "mixed", min: 3 } as const;
	const run = characterRuns("か\u3099 …◎\r\n123🏳️\u200d🌈", pattern);
	assert.deepEqual(run.next().value, { start: 7, end: 10, length: 3 });
	assert.deepEqual(run.next(), { done: true, value: 9 });
	for (const [text, value] of [
		["", 0],
		["あ𠮷", 2],
		["𠮷\u{E0100}\t", 2],
	] as const) {
		assert.deepEqual(characterRuns(text, pattern).next(), {
			done: true,
			value,
		});
	}
	const end = characterRuns("000", pattern);
	assert.equal(end.next().done, false);
	assert.deepEqual(end.next(), { done: true, value: 3 });
});
