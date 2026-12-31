import assert from "node:assert/strict";
import { test } from "node:test";

test("finds adjacent quote moves in both directions and skips edits to words alone", async () => {
	const api = await import("../src/analysis/quote-changes.mts").catch(
		() => null,
	);
	assert(api);
	const pairs = [
		["「猫」花", "「猫花」"],
		["声「花の」雨", "声「花」の雨"],
		["前注「語」後", "前「語」注後"],
		["空「日」「山」", "空「月」「川」"],
		["「葉」", "『葉』"],
		["星", "星」"],
		["光｣", "光"],
		[`「${"花".repeat(600)}`, "雨"],
	];
	const rows = pairs.map(([original, text], i) => ({
		book: "b",
		page: i + 1,
		url: "u",
		original,
		text: text ?? "",
	}));
	const r = api.quoteChanges(rows, 0, 8);
	assert.deepEqual([r.total, r.coarse, r.pages, r.next], [7, 1, 6, null]);
	const [a, b, c, d, e, f, g] = r.items;
	assert.deepEqual([a?.original.match, a?.current.match], ["」花", "花」"]);
	assert.deepEqual([b?.original.match, b?.current.match], ["の」", "」の"]);
	assert.deepEqual([b?.original.start, b?.current.end], [3, 5]);
	assert.deepEqual([c?.original.match, d?.current.match], ["「", "』"]);
	assert.equal(e?.current.match, "」");
	assert.equal(f?.original.match, "｣");
	assert(g?.coarse);
	assert.equal(g.original.match, null);
	assert.equal(api.quoteChanges(rows, 3, 2).next, 5);
});
