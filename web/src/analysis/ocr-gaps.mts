import { location, windowFields } from "./catalog.mts";
import { excerpt } from "./concordance.mts";
import { collect } from "./corpus.mts";
import { choice, integer } from "./fields.mts";
import { singleReading } from "./ocr-readings.mts";
import { readPage } from "./pages.mts";
import { AnalysisError } from "./problems.mts";
import { coverage, reading } from "./reading-anchors.mts";
import { tool } from "./tool.mts";

export const ocrGaps = tool(
	"ocr_gaps",
	"Locate passages on a page or one OCR reading without unique ordered matches. Try longest alignment when short matches cross. Verify on the scan.",
	{
		...location,
		source: choice(["current", "original"], "current"),
		normalization: choice(["NFC", "NFKC"], "NFC"),
		alignment: choice(["strict", "longest"], "strict"),
		reading: singleReading,
		side: choice(["both", "page", "reading"], "both"),
		min: integer(1, 65536, 1),
		...windowFields,
	},
	async (args, source, signal) => {
		const { pages } = await collect(source, [args.book], signal);
		signal.throwIfAborted();
		const page = readPage(
			pages,
			args.page,
			0,
			32000000,
			args.source === "original",
		);
		const { text, ...citation } = page;
		if (Buffer.byteLength(text) > 65536) throw new AnalysisError("comparison");
		const other = args.reading.text;
		const found = coverage(
			reading(text, args.normalization),
			reading(other, args.normalization),
			args.alignment,
		);
		const data = (["page", "reading"] as const)
			.filter((side) => args.side === "both" || side === args.side)
			.flatMap((side) =>
				found[side].gaps
					.filter((g) => g.units >= args.min)
					.map((g) => ({ ...g, side })),
			)
			.sort((a, b) => b.units - a.units);
		const end = args.skip + args.take;
		const items = data.slice(args.skip, end).map((g) => {
			const { before, match, after } = excerpt(
				g.side === "page" ? page : { ...page, text: other },
				g.start,
				g.end,
			);
			return { ...g, before, match, after };
		});
		const counts = ({ units, matched }: typeof found.page) => ({
			units,
			matched,
			unmatched: units - matched,
		});
		return {
			...citation,
			engine: args.reading.engine,
			normalization: args.normalization,
			alignment: args.alignment,
			analysis: {
				page: counts(found.page),
				reading: counts(found.reading),
				crossed: found.crossed,
				recovered: found.recovered,
			},
			total: data.length,
			items,
			next: end < data.length ? end : null,
		};
	},
);
