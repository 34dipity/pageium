import assert from "node:assert/strict";
import { test } from "node:test";

test("shares dictionary fields without copying surface forms or unknown spellings", async () => {
	const api = await import("../src/analysis/word-tags.mts").catch(() => null);
	assert(api);
	const { analyze, withDictionary } = await import(
		"../src/analysis/morphology.mts"
	);
	const forms = withDictionary((t) => analyze(t, "東京 東京 XYZ123ABC"));
	const [first, again] = forms,
		unknown = forms.at(-1);
	assert(first && again && unknown?.unknown);
	const tags = new api.WordTags();
	assert.equal(tags.add(first), 0);
	assert.equal(tags.add(again), 0);
	assert.equal(tags.add(unknown), 1);
	const data = tags.bytes();
	assert(!data.includes("東京"));
	assert(!data.includes("XYZ123ABC"));
	const rows = api.parseTags(data);
	assert.equal(rows.length, 2);
	assert.equal(rows[0]?.[3], "地域");
	assert.equal(rows[0]?.[7], true);
	assert.equal(rows[1]?.[7], null);
	for (const bad of [
		{},
		[1],
		[["known"]],
		[[true, "noun", null, null, null, null, null, null, null]],
	])
		assert.throws(() => api.parseTags(Buffer.from(JSON.stringify(bad))));
});
