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

test("avoid assigning the year after an invalid month or a backward step", () => {
	const labels = [
		"平成2・2",
		"５",
		"４",
		"７",
		"平成3・9",
		"13",
		"8",
		"昭和0",
		"12",
		"平成元・0",
		"二",
		"昭和五",
		"6",
		"昭和五・3",
		"3",
		"令和元・2",
	];
	const result = Array.from(
		eraRows([page(1, labels.map((s) => `${s}　記録`).join("\n"))]),
	);
	assert.deepEqual(
		result.map((t) => t.kind),
		[
			"printed",
			"carried",
			"backward",
			"missing",
			"printed",
			"invalid",
			"missing",
			"invalid",
			"missing",
			"invalid",
			"missing",
			"printed",
			"carried",
			"printed",
			"carried",
			"printed",
		],
	);
	assert.deepEqual(
		result.map((t) => t.year),
		[2, 2, null, null, 3, null, null, 0, null, 1, null, 5, 5, 5, 5, 1],
	);
	assert.equal(result[2]?.previous?.match, "５");
	assert.equal(result[12]?.yearLabel?.match, "昭和五");
	assert.equal(result[14]?.yearLabel?.match, "昭和五・3");
	assert.equal(result[15]?.yearLabel?.match, "令和元・2");
});
