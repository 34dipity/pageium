import assert from "node:assert/strict";
import { test } from "node:test";

test("maps dictionary offsets to the printed form across scripts and whitespace", async () => {
	const api = await import("../src/analysis/morphology.mts").catch(() => null);
	assert(api);
	const text = "𠮷\t海を渡った\n船。XYZ";
	const result = api.withDictionary((t) => api.analyze(t, text));
	assert.equal(result[0]?.unknown, true);
	assert.equal(result[0]?.lemma, null);
	assert.equal(result[1]?.reading, "ウミ");
	const verb = result.find((w) => w.part === "動詞");
	assert(verb);
	assert.equal(verb.surface, "渡っ");
	assert.equal(verb.lemma, "渡る");
	assert.equal(verb.start, 5);
	assert.equal(verb.end, 7);
	assert.equal(verb.form, "連用タ接続");
	assert.equal(result.at(-1)?.reading, null);
	for (const w of result) assert.equal(text.slice(w.start, w.end), w.surface);
});
