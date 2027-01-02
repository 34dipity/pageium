import { choice } from "./fields.mts";
import { japaneseLetter } from "./mark-fields.mts";

const boundaries = ["letters", "punctuation"] as const;
export type ReadingBoundary = (typeof boundaries)[number];
export const readingBoundary = choice(boundaries, "letters");

const punctuation = /^\p{P}$/u;
export function matchesBoundary(
	left: string,
	right: string,
	boundary: ReadingBoundary,
) {
	if (boundary === "letters")
		return japaneseLetter(left) && japaneseLetter(right);
	return (
		(punctuation.test(left) && japaneseLetter(right)) ||
		(japaneseLetter(left) && punctuation.test(right))
	);
}
