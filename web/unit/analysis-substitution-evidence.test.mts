import assert from "node:assert/strict";
import test from "node:test";

test("counts each supporting page once and cites a different page", async () => {
	const api = await import("../src/analysis/substitution-evidence.mts").catch(
		() => null,
	);
	assert(api);

	const pages = [
		"読みに来る。読みに来た。",
		"読みに来る。見に来た。",
		"読みに来た。",
		"読みに来\u{e0101}た。",
	].map((text, i) => ({ book: "a", page: i + 1, text, url: "ref" }));
	const [one, two, three, four] = pages;
	assert(one && two && three && four);
	const terms = new Set([
		"み11",
		"11来",
		"み11来",
		"みに",
		"みに来",
		"見に来",
		"みの来",
		"読みに来\u{e0101}",
	]);
	const select = api.phraseEvidence(pages, terms);
	const first = select(one),
		second = select(two),
		last = select(four);
	assert.equal(first("みに").pages, 3);
	assert.equal(first("みに来").pages, 2);
	assert.equal(first("みに来").sample?.page, two);
	assert.equal(first("みに来").sample?.start, 1);
	assert.equal(second("みに来").sample?.page, one);
	assert.equal(second("見に来").pages, 0);
	assert.equal(second("見に来").sample, undefined);
	assert.equal(last("みの来").pages, 0);
	assert.equal(last("みに来").pages, 3);
	assert.equal(last("読みに来\u{e0101}").pages, 0);
	assert.equal(first("み11").pages, 0);
});
