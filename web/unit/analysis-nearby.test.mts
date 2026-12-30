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

test("keeps wrapped lines together and separates paragraphs across newline conventions", async () => {
	const { nearby } = await import("../src/analysis/nearby.mts");
	const pages = [
		"\r\n\r\n",
		"\r\n \t\r\n",
		"\n\n",
		"\r\r",
		"\u2029",
		"x".repeat(150),
		"\n",
		"\r\n",
		"、",
	].map((gap, i) => ({
		text: `海${gap}山`,
		page: i + 1,
		url: "u",
		book: "b",
	}));
	const result = nearby(pages, { query: "海", field: "lemma" }, 2, 1, 0, 2);
	assert.equal(result.matches, 9);
	assert.equal(result.terms[0]?.term, "山");
	assert.equal(result.terms[0]?.right, 3);
	assert.equal(result.terms[0]?.sample.page, 7);
});
