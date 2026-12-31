import assert from "node:assert/strict";
import { test } from "node:test";

test("prepares each distinct visible reading once and enforces the dictionary limit", async () => {
	const api = await import("../src/analysis/prepare-words.mts").catch(
		() => null,
	);
	assert(api);
	const { analyze, withDictionary } = await import(
		"../src/analysis/morphology.mts"
	);
	const { readingKey } = await import("../src/analysis/word-identity.mts");
	const { parseTags } = await import("../src/analysis/word-tags.mts");
	const { unpackWords } = await import("../src/analysis/word-spans.mts");
	const pages = [
		"海に渡る。",
		" \n",
		"海に渡る。",
		" 海に渡る。",
		"𠮷と森",
	].map((text, i) => ({
		text,
		page: i + 1,
		book: "a",
		url: "u",
		original: "hidden",
	}));
	const { tags, rows, tokens } = api.prepareWords(pages);
	assert.equal(rows.size, 3);
	assert(!rows.has(readingKey("hidden")));
	let count = 0;
	withDictionary((t) => {
		for (const raw of new Set(
			pages.map((x) => x.text).filter((s) => s.trim()),
		)) {
			const bytes = rows.get(readingKey(raw));
			assert(bytes);
			const words = analyze(t, raw);
			assert.deepEqual(unpackWords(parseTags(tags), raw, bytes), words);
			count += words.length;
		}
	});
	assert.equal(tokens, count);
	assert.throws(() =>
		api.prepareWords([
			{ text: "あ".repeat(22000), book: "a", url: "u", page: 1 },
		]),
	);
});
