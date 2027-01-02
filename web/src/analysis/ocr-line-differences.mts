import { location, windowFields } from "./catalog.mts";
import { collect } from "./corpus.mts";
import { choice } from "./fields.mts";
import { compareLines } from "./mutual-matches.mts";
import { singleReading } from "./ocr-readings.mts";
import { pageReading } from "./pages.mts";
import type { ReadingLine } from "./reading-lines.mts";
import { tool } from "./tool.mts";

function citeLine(
	raw: string,
	{ line, start, end, points, pairs }: ReadingLine,
) {
	const text = end - start > 512 ? null : raw.slice(start, end);
	return { line, start, end, text, length: points.length, pairs: pairs.size };
}

export const ocrLineDifferences = tool(
	"ocr_line_differences",
	"Compare one page with one OCR reading even if columns move. Use the original line ranges to check both readings on the scan. Scores measure similarity.",
	{
		...location,
		source: choice(["current", "original"], "current"),
		reading: singleReading,
		...windowFields,
	},
	async (args, source, signal) => {
		const { pages } = await collect(source, [args.book], signal);
		signal.throwIfAborted();
		const { text, ...citation } = pageReading(
			pages,
			args.page,
			args.source === "original",
		);
		const { sharedLines, matches } = compareLines(text, args.reading.text);
		const end = args.skip + args.take;
		const items = matches
			.slice(args.skip, end)
			.map(({ page, reading, ...details }) => ({
				page: citeLine(text, page),
				reading: citeLine(args.reading.text, reading),
				...details,
			}));
		return {
			...citation,
			engine: args.reading.engine,
			sharedLines,
			total: matches.length,
			items,
			next: end < matches.length ? end : null,
		};
	},
);
