import assert from "node:assert/strict";
import { test } from "node:test";

test("maps repeated normalized passages to their own source graphemes", async () => {
	const api = await import("../src/analysis/passage-span.mts").catch(
		() => null,
	);
	assert(api);
	const text = "  𠮷㍻　ＡＢ\n\t𠮷㍻ \u200b ＡＢ e\u0301";
	const span = api.passageSpan(text, 7, "𠮷平成 AB");
	assert.equal(span.start, text.lastIndexOf("𠮷"));
	assert.equal(text.slice(span.start, span.end), "𠮷㍻ \u200b ＡＢ");
	const part = api.passageSpan(text, 2, "成");
	assert.equal(text.slice(part.start, part.end), "㍻");
	const accent = api.passageSpan(text, 14, "é");
	assert.equal(text.slice(accent.start, accent.end), "e\u0301");
	assert.throws(() => api.passageSpan(text, 3, "unrelated"));
});
