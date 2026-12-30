import assert from "node:assert/strict";
import { test } from "node:test";

test("distinguishes changes in the reading analyzer and shared dictionary fields", async () => {
	const api = await import("../src/analysis/word-identity.mts").catch(
		() => null,
	);
	assert(api);
	const { readingKey, tagDigest, spanDigest, wordRules, dictionary } = api;
	const variants = [
		"あい",
		"あ い",
		"あ い ",
		"あ\nい",
		"ｱ",
		"ア",
		"は\u3099",
		"ば",
		"𠮷",
		"吉",
	];
	const keys = variants.map(readingKey);
	assert.equal(new Set(keys).size, variants.length);
	for (const value of [
		dictionary.version,
		process.versions.node,
		process.versions.icu,
		process.versions.unicode,
	])
		assert(value && wordRules.includes(value));
	const one = Buffer.from([1]),
		two = Buffer.from([2]);
	const id = readingKey("海"),
		a = tagDigest(one),
		digest = spanDigest(id, a, one);
	assert.notEqual(digest, spanDigest(readingKey("山"), a, one));
	assert.notEqual(digest, spanDigest(id, tagDigest(two), one));
	assert.notEqual(digest, spanDigest(id, a, two));
});
