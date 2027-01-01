import assert from "node:assert/strict";
import { test } from "node:test";
import { eraRows } from "../src/analysis/era-rows.mts";

function page(n: number, text: string, book = "a") {
	return { book, page: n, text, url: "citation" };
}

test("reset years at book boundaries and gaps in the rows", () => {
	const prior = page(1, "昭和８・２　工事");
	const reading = "３　竣工";
	for (const p of [page(3, reading), page(2, reading, "b")]) {
		const [a, b] = Array.from(eraRows([prior, p]));
		assert(a && b);
		assert.equal(a.kind, "printed");
		assert.equal(b.kind, "missing");
		assert.equal(b.yearLabel, null);
	}
	for (const split of [
		"",
		"　",
		"見出し",
		"日付　内容",
		"6 内容",
		"昭和九・　工事",
		"４　 ",
		"令和２・１・２　着工",
		"５　\n１",
	]) {
		const r = Array.from(eraRows([prior, page(2, split), page(3, reading)]));
		assert.equal(r.at(-1)?.kind, "missing", split);
		assert.equal(r.length, 2);
	}
	for (const sep of ["\n", "\r", "\r\n", "\u2028", "\u2029"]) {
		const [a, b] = Array.from(
			eraRows([page(1, prior.text + sep), page(2, reading)]),
		);
		assert.equal(b?.kind, "carried");
		assert.equal(b?.yearLabel, a?.label);
		assert.equal(
			Array.from(eraRows([page(1, prior.text + sep + sep + reading)])).at(-1)
				?.kind,
			"missing",
		);
	}
});
