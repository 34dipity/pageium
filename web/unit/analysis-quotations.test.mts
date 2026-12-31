import assert from "node:assert/strict";
import { test } from "node:test";

test("follows nested quotations across consecutive readings and consumes each mark once", async () => {
	const api = await import("../src/analysis/quotations.mts").catch(() => null);
	assert(api);
	const page = (text: string, page: number, book = "a") => ({
		text,
		page,
		book,
		url: "url",
	});
	const pages = [
		page("𠮷「雨『", 1),
		page("水』風」｢海｣「音』「続", 2),
		page("き」", 4),
		page("「", 5),
		page("　\u200b", 6),
		page("」『", 7),
		page("』", 8, "b"),
	];
	const items = Array.from(api.quotations(pages));
	assert.equal(
		items.map((t) => t.kind).join(" "),
		"paired paired paired mismatch open close open close open close",
	);
	assert.deepEqual(
		items.map((t) => t.depth),
		[2, 1, 1, 1, 1, 0, 1, 0, 1, 0],
	);
	assert.equal(items[0]?.opening?.start, 4);
	assert.equal(items[0]?.closing?.start, 1);
	assert.equal(items[0]?.opening?.page.page, 1);
	assert.equal(items[0]?.closing?.page.page, 2);
	assert.equal(items[3]?.opening?.expected, "」");
	assert.equal(items[4]?.boundary, "gap");
	assert.equal(items[6]?.boundary, "blank");
	assert.equal(items[8]?.boundary, "edge");
	assert.equal(items[9]?.boundary, "edge");
	assert.throws(
		() => Array.from(api.quotations([page("「".repeat(8193), 1)])),
		/limit/,
	);
});
