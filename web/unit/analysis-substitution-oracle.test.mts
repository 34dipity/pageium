import assert from "node:assert/strict";
import test from "node:test";
import { rankSubstitutions } from "../src/analysis/substitution-ranking.mts";

test("checks both offsets and the entire replacement for earlier edits", async () => {
	const api = await import("../src/analysis/revision-agreement.mts").catch(
		() => null,
	);
	assert(api);
	const page = {
		text: "𠮷に雨。朝の光",
		original: "𠮷11雨。朝11光",
		page: 1,
		book: "A",
		url: "source",
	};
	const at = { page, start: 2, end: 4, output: "に" };
	const later = { page, start: 7, end: 9, output: "の" };
	const choices = [
		at,
		later,
		{ ...at, end: 3 },
		{ ...at, start: 3 },
		{ ...at, output: "の" },
		{ ...later, output: "に" },
	];
	assert.deepEqual([...api.agreement(choices)], [at, later]);
});

test("agrees with a direct search after excluding each target page", () => {
	const pairs = ["花水", "山鳥", "春雪", "海雲"] as const;
	const forms = ["の", "に", "へ"];
	const pages = Array.from({ length: 64 }, (_, i) => {
		const left = pairs[i % 4]?.charAt(0) ?? "",
			right = pairs[i % 4]?.charAt(1) ?? "";
		const word = forms[Math.floor(i / 4) % 3] ?? "";
		const edit = i < 32;
		const input = `${left}11${right}`;
		const printed = `${left}${word}${right}`;
		const original = edit ? `${input}。${input}` : undefined;
		const text = `${edit || i < 52 ? printed : input}。${printed}`;
		return {
			book: i % 5 < 2 ? "B" : "A",
			page: i + 1,
			url: "ref",
			original,
			text,
			input,
			printed,
			word,
			left,
			right,
		};
	});
	let tested = 0;
	for (const target of ["current", "original", "unreviewed"] as const)
		for (const evidence of ["selection", "same_book"] as const)
			for (const maxPairPages of [0, 1, 2, 5])
				for (const minPages of [1, 5, 10]) {
					const expected = [];
					for (const p of pages) {
						if (target === "unreviewed" && p.original) continue;
						const view = target === "original" ? p.original : p.text;
						if (!view) continue;
						const others = pages.filter(
							(q) => q !== p && (evidence === "selection" || q.book === p.book),
						);
						const count = (value: string) =>
							others.filter((q) => q.text.includes(value)).length;
						for (const hit of view.matchAll(/11/gu)) {
							const l = count(`${p.left}11`),
								r = count(`11${p.right}`),
								n = count(p.input);
							for (const output of forms) {
								const edits = others.filter(
									(q) => q.word === output && q.original,
								).length;
								const uses = count(`${p.left}${output}${p.right}`);
								if (
									edits < minPages ||
									Math.max(l, r) > maxPairPages ||
									uses < 2 * (n + 1)
								)
									continue;
								expected.push({
									page: p.page,
									start: hit.index,
									output,
									edits,
									uses,
									n,
									l,
									r,
									score: (edits * uses) / (n + 1),
								});
							}
						}
					}
					expected.sort(
						(x, y) =>
							y.score - x.score ||
							y.edits - x.edits ||
							y.uses - x.uses ||
							x.page - y.page ||
							x.start - y.start ||
							(x.output < y.output ? -1 : 1),
					);
					const { rows } = rankSubstitutions(pages, {
						target,
						evidence,
						maxPairPages,
						minPages,
					});
					const actual = rows.map((r) => ({
						page: r.page.page,
						start: r.start,
						output: r.output,
						edits: r.pages,
						uses: r.proposed,
						n: r.observed,
						l: r.leftPages,
						r: r.rightPages,
						score: r.score,
					}));
					assert.deepEqual(actual, expected);
					tested += actual.length;
				}
	assert(tested > 100);
});
