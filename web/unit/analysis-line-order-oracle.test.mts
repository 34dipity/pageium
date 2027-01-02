import assert from "node:assert/strict";
import test from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("matches direct counts under changes in line order and training text", async () => {
	const heads = Array.from("甲乙丙丁戊己庚辛壬癸子丑");
	const lines = heads.map(
		(h, i) => `${h}一二三四五六七八${String.fromCharCode(i + 97)}`,
	);
	const passage = lines.join("\r\n");
	const proof = lines
		.map((s, i) => `${s.at(-1)}${heads[(i + 2) % 12]}`.repeat(2))
		.join("\n");
	const book = "0".repeat(64);
	const variants = [
		...lines.filter((_, i) => !(i % 2)),
		...lines.filter((_, i) => i % 2),
	];
	let positives = 0,
		negatives = 0;
	for (const seq of [lines, variants, [...lines].reverse()]) {
		for (let m = 0; m < 16; m++) {
			const evidence = proof
				.split("\n")
				.map((r, i) => (m & (1 << (i % 4)) ? r.repeat(4) : r));
			const candidates = seq.map((s, i) => (m === i ? "" : s));
			const active = m === 15 ? passage : candidates.join("\n");
			const p = active.split(/\r?\n/u);
			if (p.at(-1) === "") p.pop();
			const source = {
				base: "https://host/",
				books: async () => [{ id: book, title: "A", folder: "" }],
				text: async () => ({ pages: [active, evidence.join("\n")] }),
			};
			const count = (needle: string) =>
				evidence.reduce(
					(n, row) =>
						n + [...row].filter((_, j) => row.startsWith(needle, j)).length,
					0,
				);
			let tally = 0,
				n = 0;
			const pairs = new Set<string>(),
				sides = new Set<number>();
			for (let i = 0; i < 10; i++) {
				const x = p[i]?.trim().at(-1),
					y = p[i + 1]?.[0],
					z = p[i + 2]?.[0];
				if (!x || !y || !z || [x, y, z].some((c) => count(c) < 2)) continue;
				n++;
				const ratio = (c: string) => (count(x + c) + 0.25) / (count(c) + 0.25);
				const delta =
					count(x + y) + count(x + z) ? Math.log2(ratio(z) / ratio(y)) : 0;
				tally += delta;
				if (delta > 2 && count(x + z)) {
					pairs.add(x + z);
					sides.add(i % 2);
				}
			}
			const expected = Math.round(1000 * tally) / 1000;
			const positive =
				p.length === 12 &&
				n >= 8 &&
				pairs.size >= 3 &&
				sides.size === 2 &&
				expected >= 20;
			const result = await execute(
				"line_order_candidates",
				{},
				source,
				new AbortController().signal,
			);
			assert(result.ok, result.text);
			const data = JSON.parse(result.text);
			assert.equal(
				data.total,
				Number(positive),
				`variant ${m}, stream starting with ${seq[0]}, score ${expected}`,
			);
			if (positive) {
				positives++;
				assert.equal(data.items[0].score, expected);
			} else negatives++;
		}
	}
	assert(positives && negatives);
});
