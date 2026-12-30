import assert from "node:assert/strict";
import { test } from "node:test";

test("counts directed word pairs within a page and stops at sentence boundaries", async () => {
	const api = await import("../src/analysis/nearby.mts").catch(() => null);
	assert(api);
	const pages = ["山と海を渡る。空と海！猫", "犬。海と山", "山"].map(
		(text, i) => ({ text, book: "a", url: "u", page: i + 1 }),
	);
	const r = api.nearby(pages, { query: "海", field: "lemma" }, 3, 1, 0, 10);
	assert.equal(r.matches, 3);
	const mountain = r.terms.find((t) => t.term === "山");
	assert(mountain);
	assert.deepEqual(
		[
			mountain.left,
			mountain.right,
			mountain.sample.start,
			mountain.anchor.start,
		],
		[1, 1, 0, 2],
	);
	assert(!r.terms.find((t) => t.term === "猫" || t.term === "犬"));
	assert.equal(r.terms.find((t) => t.term === "渡る")?.right, 1);
	assert.equal(
		api.nearby(pages, { query: "海", field: "lemma" }, 1, 1, 0, 1).terms[0]
			?.term,
		"と",
	);
});
