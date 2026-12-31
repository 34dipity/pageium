import assert from "node:assert/strict";
import { test } from "node:test";

test("joins adjacent name parts without crossing punctuation or a new line", async () => {
	const api = await import("../src/analysis/name-groups.mts").catch(() => null);
	assert(api);
	const { analyze, withDictionary } = await import(
		"../src/analysis/morphology.mts"
	);
	withDictionary((t) => {
		const values = (text: string, joined: boolean) =>
			Array.from(api.names(text, analyze(t, text), joined));
		const text = "📚山田　太郎が東京都に行く。山田・太郎。山田\n太郎";
		const matches = values(text, true);
		assert.deepEqual(
			matches.map((n) => n.term),
			["山田太郎", "東京都", "山田", "太郎", "山田", "太郎"],
		);
		assert.deepEqual(
			matches.slice(0, 2).map((n) => n.role),
			["full", "area"],
		);
		const first = matches[0];
		assert(first);
		assert.equal(text.slice(first.start, first.end), "山田　太郎");
		assert.deepEqual(
			first.parts.map((w) => [w.start, w.end]),
			[
				[2, 4],
				[5, 7],
			],
		);
		assert.deepEqual(
			values("山田 太郎", false).map((n) => n.term),
			["山田", "太郎"],
		);
		for (const gap of [" ", "\t", "　", ""])
			assert.equal(values(`山田${gap}太郎`, true)[0]?.term, "山田太郎");
		for (const gap of ["。", "\r\n", "\u2028", "「」", " ".repeat(128)])
			assert(!values(`山田${gap}太郎`, true).some((n) => n.role === "full"));
	});
});
