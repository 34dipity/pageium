import assert from "node:assert/strict";
import { test } from "node:test";
import { runPages } from "../src/analysis/run-pages.mts";
import { textRuns } from "../src/analysis/text-runs.mts";

test("every ranked page agrees with the run list and the first longest citation", () => {
	const pages = [
		{
			book: "b",
			page: 2,
			url: "b2",
			text: "1234\n1.3.\u2028００",
			original: "",
		},
		{
			book: "b",
			page: 3,
			url: "b3",
			text: "\r\n１２…日00",
			original: "１２…12",
		},
		{
			book: "a",
			page: 1,
			url: "a1",
			text: "○".repeat(530),
			original: "１１九九九九",
		},
		{
			book: "a",
			page: 2,
			url: "a2",
			text: "\t…1、３\n１１０",
			original: "00　1\n2345",
		},
	];
	const counter = new Intl.Segmenter("ja", { granularity: "grapheme" });
	for (const source of ["original", "current"] as const) {
		for (const kind of ["mixed", "repeated"] as const) {
			for (const characters of [undefined, "１２01", "日"]) {
				const args = { source, kind, characters, min: 2, skip: 0, take: 20 };
				const plain = textRuns(pages, args);
				assert.equal(plain.next, null);
				const expected = pages.flatMap((p) => {
					const hits = plain.items.filter((h) => h.url === p.url);
					if (!hits.length) return [];
					const matched = hits.reduce((n, h) => n + h.length, 0);
					const reading = source === "original" ? p.original : p.text;
					const size = Array.from(counter.segment(reading)).length;
					return [
						{
							runs: hits.length,
							characters: matched,
							pageCharacters: size,
							density: matched / size,
							longest: hits.toSorted((a, b) => b.length - a.length)[0],
						},
					];
				});
				for (const order of ["characters", "density", "runs"] as const) {
					const rows = expected.toSorted((a, b) => b[order] - a[order]);
					for (let skip = 0; skip <= rows.length; skip++) {
						const r = runPages(pages, { ...args, take: 1, skip }, order);
						for (const key of [
							"total",
							"pages",
							"books",
							"characters",
							"longest",
						] as const)
							assert.deepEqual(r[key], plain[key]);
						assert.deepEqual(r.items, rows.slice(skip, skip + 1));
						assert.equal(r.next, skip + 1 < rows.length ? skip + 1 : null);
					}
				}
			}
		}
	}
});
