import assert from "node:assert/strict";
import test from "node:test";

test("requires different joins in both streams and picks the strongest span", async () => {
	const api = await import("../src/analysis/line-order.mts").catch(() => null);
	assert(api);
	const { countLines } = await import("../src/analysis/line-pairs.mts");
	const rows = countLines(`skip\n${"本文\r\n".repeat(24)}`, new Map());
	function links(n: number, variants = 3) {
		return rows.map((_, i) =>
			i < 1 || i > n
				? null
				: {
						line: i + 1,
						last: "x",
						gain: 3,
						near: { first: "z", pairs: 0, count: 4 },
						alternate: { first: String(i % variants), pairs: 2, count: 4 },
					},
		);
	}
	const top = api.strongest(rows, links(22));
	assert(top);
	assert.deepEqual(
		[top.start, top.firstLine, top.lastLine, top.compared, top.score],
		[5, 2, 25, 22, 66],
	);
	assert.deepEqual(
		top.examples.map((e) => e.line),
		[2, 3],
	);
	assert.equal(api.strongest(rows, links(22, 2)), null);
	assert.equal(api.strongest(rows, links(7)), null);
	assert.equal(api.strongest(rows, links(8))?.score, 24);
	assert.equal(api.strongest(rows, links(16))?.score, 48);
	assert.equal(
		api.strongest(
			rows,
			links(22).map((r, i) => (i % 2 || !r ? r : { ...r, gain: 2 })),
		),
		null,
	);
	assert.equal(
		api.strongest(
			rows,
			links(22).map(
				(r) => r && { ...r, alternate: { ...r.alternate, pairs: 0 } },
			),
		),
		null,
	);
});
