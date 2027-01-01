import { choice } from "./fields.mts";

const layouts = ["inline", "wrapped", "all"] as const;
export type ReadingLayout = (typeof layouts)[number];
export const readingLayout = choice(layouts, "inline");
export function matchesLayout(
	layout: ReadingLayout,
	before: boolean,
	after: boolean,
) {
	if (before && after) return false;
	return (
		layout === "all" || layout === (before || after ? "wrapped" : "inline")
	);
}
