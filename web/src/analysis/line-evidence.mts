import type { Counts, Line } from "./line-pairs.mts";
export function compareLines(
	lines: Line[],
	all: Counts,
	local: Counts,
	minLength: number,
) {
	const other = (key: string) => (all.get(key) ?? 0) - (local.get(key) ?? 0);
	return lines.map(({ length, last }, i) => {
		const one = lines[i + 1],
			two = lines[i + 2];
		if (
			!one ||
			!two ||
			Math.min(length, one.length, two.length) < minLength ||
			other(last) < 2
		)
			return null;
		const support = (first: string) => ({
			first,
			pairs: other(last + first),
			count: other(first),
		});
		const near = support(one.first),
			alternate = support(two.first);
		if (Math.min(near.count, alternate.count) < 2) return null;
		const gain =
			near.pairs || alternate.pairs
				? Math.log2(
						((alternate.pairs + 0.25) * (near.count + 0.25)) /
							((near.pairs + 0.25) * (alternate.count + 0.25)),
					)
				: 0;
		return { line: i + 1, last, near, alternate, gain };
	});
}
export type Comparison = NonNullable<ReturnType<typeof compareLines>[number]>;
