import { location, windowFields } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { choice, integer } from "./fields.mts";
import { InputError, tool } from "./tool.mts";
export const morphology = tool(
	"morphology",
	"Inspect Japanese word forms, readings and parts of speech on a page. Start at a UTF-16 offset. Treat dictionary readings as estimates.",
	{
		...location,
		...windowFields,
		start: integer(0, 32000000, 0),
		source: choice(["current", "original"], "current"),
	},
	async (a, source, signal) => {
		const { pages } = await collect(source, [a.book], signal);
		const page = pages.find((p) => p.page === a.page);
		if (!page) throw new InputError();
		const { tagPage } = await import("./tag-page.mts");
		return tagPage(page, a.source, a.start, a.skip, a.take);
	},
);
