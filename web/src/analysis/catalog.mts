import { fold } from "../page-text.mts";
import { collect } from "./corpus.mts";
import { book, choice, integer, optional, query } from "./fields.mts";
import { readPage } from "./pages.mts";
import { tool } from "./tool.mts";

export const windowFields = {
	skip: integer(0, 32000000, 0),
	take: integer(1, 20, 8),
};
export const location = { book, page: integer(1, 100000) };

export const listBooks = tool(
	"list_books",
	"Find visible titles and IDs by title or folder. Pass next as skip to continue.",
	{ query: optional(query), ...windowFields },
	async ({ query, skip, take }, source, signal) => {
		const pattern = fold(query ?? "");
		const titles = await source.books(signal);
		const found = titles.filter(
			({ title, folder }) =>
				fold(title).includes(pattern) || fold(folder).includes(pattern),
		);
		const end = skip + take;
		return {
			total: found.length,
			books: found.slice(skip, end),
			next: end < found.length ? end : null,
		};
	},
);

export const page = tool(
	"read_page",
	"Read a cited page from one book. Pages start at 1. Pass next as the UTF-16 start offset. Reviewed pages also have an original.",
	{
		...location,
		source: choice(["current", "original"], "current"),
		start: integer(0, 32000000, 0),
		size: integer(16, 8000, 1800),
	},
	async (args, source, signal) => {
		const { pages } = await collect(source, [args.book], signal);
		return readPage(
			pages,
			args.page,
			args.start,
			args.size,
			args.source === "original",
		);
	},
);
