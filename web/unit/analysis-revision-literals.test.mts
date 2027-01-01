import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

async function search(args: object) {
	const id = "a".repeat(64);
	const inputs = ["01", "01", "01", "1", "０１", "", "!", "か\u3099", "が"];
	const pages = ["に", "に", "の", "に", "に", "の", "", "を", "と"].map(
		(s) => `町${s}行`,
	);
	const originals = Object.fromEntries(
		inputs.map((s, i) => [i + 1, `町${s}行`]),
	);
	pages.push(Object.values(originals).slice(2).join("。"));
	const source = {
		base: "https://host/",
		books: async () => [{ id, title: "Book", folder: "" }],
		text: async () => ({ pages, originals }),
	};
	const response = await execute(
		"revision_candidates",
		{ width: 1, minPages: 1, target: "unreviewed", ...args },
		source,
		new AbortController().signal,
	);
	assert(response.ok, response.text);
	return JSON.parse(response.text);
}
test("filter either side of an edit without hiding competing readings", async () => {
	const all = await search({});
	assert.equal(all.total, 8);
	const selected = await search({ imported: "01", replacement: "に" });
	assert.equal(selected.total, 1);
	const [item] = selected.items;
	assert.deepEqual(
		[item.target.match, item.output, item.pages, item.competing],
		["01", "に", 2, 1],
	);
	assert.deepEqual(
		[selected.indexed, selected.targets],
		[all.indexed, all.targets],
	);
	assert.equal((await search({ imported: "01" })).total, 2);
	assert.equal((await search({ replacement: "に" })).total, 3);
	assert.equal((await search({ imported: "" })).items[0].output, "の");
	assert.equal((await search({ replacement: "" })).items[0].target.match, "!");
	assert.equal((await search({ imported: "か\u3099" })).items[0].output, "を");
	assert.equal((await search({ imported: "が" })).items[0].output, "と");
	assert.equal((await search({ imported: "1", replacement: "の" })).total, 0);
});
