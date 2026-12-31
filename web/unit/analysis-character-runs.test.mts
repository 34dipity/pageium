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
