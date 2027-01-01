export function characterInk(glyphs: boolean[][]) {
	if (glyphs.length !== 3 || glyphs.some((g) => g.length !== 54 * 90))
		throw new Error("Expected three 54 by 90 pixel samples");
	const ink = glyphs.map((g) => g.filter(Boolean).length);
	const differences = glyphs.flatMap((g, i) =>
		glyphs
			.slice(i + 1)
			.map((other) => g.filter((pixel, j) => pixel !== other[j]).length),
	);
	return { minInk: Math.min(...ink), minDifference: Math.min(...differences) };
}
