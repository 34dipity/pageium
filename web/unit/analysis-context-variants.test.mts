import assert from "node:assert/strict";
import { test } from "node:test";

test("ranks observed gap forms by page support and cites empty readings", async () => {
	const api = await import("../src/analysis/context-variants.mts").catch(
		() => null,
	);
	assert(api);
	const pages = [
		"海岸、海の岸。海の岸。",
		"海 岸。海の岸。",
		"海岸。海が岸。",
	].map((text, i) => ({ text, book: "a", url: "u", page: i + 1 }));
	const r = api.contextVariants(pages, "海", "岸", 1, 0, 2);
	assert.deepEqual([r.total, r.matches, r.next, r.pages], [3, 7, 2, 3]);
	assert.equal(r.forms[0]?.form, "");
	assert.equal(r.forms[0]?.sample.match, "");
	assert.equal(r.forms[1]?.form, "の");
	assert.equal(r.forms[1]?.pages, 2);
	assert.equal(r.forms[1]?.sample.match, "の");
	const last = api.contextVariants(pages, "海", "岸", 1, 2, 1);
	assert.equal(last.forms[0]?.sample.page, 3);
	assert.equal(last.next, null);
});
