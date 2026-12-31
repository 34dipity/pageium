import assert from "node:assert/strict";
import { test } from "node:test";
import {
	indexPhrases,
	literalHits,
} from "../src/analysis/revision-matches.mts";

test("find overlapping phrases at complete character boundaries", () => {
	const variants = new Map([
		["山山", 1],
		["山山山", 2],
		["海は", 3],
		["海ば", 4],
		["海は\u3099", 5],
		["𠮷人", 6],
		["𠮷人\u{e0100}", 7],
	]);
	const index = indexPhrases(variants);
	function hits(text: string) {
		return Array.from(literalHits(text, index), (p) => [p.at, p.value]);
	}
	assert.deepEqual(hits("山山山海は"), [
		[0, 1],
		[0, 2],
		[1, 1],
		[3, 3],
	]);
	assert.deepEqual(hits("海は\u3099海ば𠮷人\u{e0100}𠮷人"), [
		[0, 5],
		[3, 4],
		[5, 7],
		[10, 6],
	]);
	assert.deepEqual(hits("\u0600海は山"), []);
	assert.deepEqual(hits("海は\u0301"), []);
	assert.deepEqual(hits(""), []);
});
