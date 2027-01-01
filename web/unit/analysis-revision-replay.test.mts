import assert from "node:assert/strict";
import { test } from "node:test";
import { rankChanges } from "../src/analysis/revision-ranking.mts";

test("match separate searches rebuilt without each target page", () => {
	const pages = Array.from({ length: 30 }, (_, i) => {
		const input = i % 2 ? "0" : "",
			output = ["が", "の", i % 2 ? "" : "を"][Math.floor(i / 2) % 3] ?? "に";
		const repeat = 1 + (i % 3);
		return {
			book: i < 15 ? "a" : "b",
			page: (i % 15) + 1,
			url: "u",
			original: `昔${input}今。`.repeat(repeat),
			text: `昔${output}今。`.repeat(repeat),
			input,
			output,
			repeat,
		};
	});
	for (const evidence of ["selection", "same_book"] as const) {
		for (const minPages of [1, 2, 3, 5, 6]) {
			const expected = [];
			for (const target of pages) {
				const others = pages.filter(
					(p) =>
						p !== target &&
						p.input === target.input &&
						(evidence === "selection" || p.book === target.book),
				);
				const readings = new Set(others.map((p) => p.output));
				for (const output of readings) {
					const examples = others.filter((p) => p.output === output);
					if (examples.length < minPages) continue;
					for (let i = 0; i < target.repeat; i++) {
						expected.push([
							target.book,
							target.page,
							i * (3 + target.input.length) + 1,
							output,
							examples.length,
							examples.reduce((n, p) => n + p.repeat, 0),
							readings.size - 1,
							examples[0]?.book,
							examples[0]?.page,
						]);
					}
				}
			}
			const options = {
				evidence,
				minPages,
				kind: "all",
				target: "original",
				width: 1,
			} as const;
			const { rows } = rankChanges(pages, options);
			const actual = rows.map((r) => [
				r.page.book,
				r.page.page,
				r.start,
				r.output,
				r.pages,
				r.count,
				r.competing,
				r.sample.page.book,
				r.sample.page.page,
			]);
			assert.deepEqual(actual.sort(), expected.sort());
			for (const imported of [undefined, "0", ""])
				for (const replacement of [undefined, "", "が", "の", "を"]) {
					const filtered = rankChanges(pages, {
						...options,
						imported,
						replacement,
					});
					assert.deepEqual(
						filtered.rows,
						rows.filter(
							(r) =>
								(imported === undefined ||
									r.text.slice(r.start, r.end) === imported) &&
								(replacement === undefined || r.output === replacement),
						),
					);
				}
		}
	}
});
