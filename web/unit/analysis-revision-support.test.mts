import assert from "node:assert/strict";
import { test } from "node:test";
import { otherPages, training } from "../src/analysis/revision-support.mts";

test("remove the target from counts, competing readings and samples", () => {
	function changed(page: number, output: string, count = 1, book = "a") {
		return {
			book,
			page,
			url: "u",
			original: "春0秋。".repeat(count),
			text: `春${output}秋。`.repeat(count),
		};
	}
	const first = changed(1, "夏", 3),
		other = changed(2, "夏", 2),
		third = changed(1, "夏", 1, "b"),
		lone = changed(4, "風");
	const pages = [first, other, third, lone, changed(5, "水".repeat(200))];
	const all = training(pages, {
		width: 1,
		kind: "all",
		evidence: "selection",
	});
	assert.equal(all.indexed, 7);
	assert.equal(all.coarse.size, 1);
	const phrase = all.groups.get("")?.get("春0秋");
	assert(phrase);
	const [result] = otherPages(phrase, first, 2);
	assert(result);
	assert.deepEqual(
		[
			result.count,
			result.pages,
			result.sample.page,
			result.output,
			result.competing,
		],
		[3, 2, other, "夏", 1],
	);
	assert.equal(otherPages(phrase, lone, 1)[0]?.competing, 0);
	assert.equal(otherPages(phrase, first, 3).length, 0);
	const local = training(pages, {
		width: 1,
		kind: "replacement",
		evidence: "same_book",
	});
	assert.equal(local.groups.size, 2);
	const entry = local.groups.get("b")?.get("春0秋");
	assert(entry);
	assert.deepEqual(otherPages(entry, third, 1), []);
});
