import assert from "node:assert/strict";
import { location, windowFields } from "./catalog.mts";
import { excerpt } from "./concordance.mts";
import { collect } from "./corpus.mts";
import { choice } from "./fields.mts";
import { readings } from "./ocr-readings.mts";
import { readPage } from "./pages.mts";
import { AnalysisError } from "./problems.mts";
import { agreement } from "./reading-agreement.mts";
import { tool } from "./tool.mts";

export const compareOcr = tool(
	"compare_ocr",
	"Find short differences on one page where a strict majority of independent OCR engines agree. Review each match against the scan. Try longest alignment when short matches cross.",
	{
		...location,
		source: choice(["current", "original"], "current"),
		normalization: choice(["NFC", "NFKC"], "NFC"),
		alignment: choice(["strict", "longest"], "strict"),
		readings,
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
		const { gaps, ...analysis } = agreement(
			text,
			args.readings,
			args.normalization,
			args.alignment,
		);
		const inputs = new Map(args.readings.map((r) => [r.engine, r.text]));
		const end = args.skip + args.take;
		const items = gaps.slice(args.skip, end).map(({ start, end, support }) => {
			const { before, match, after } = excerpt(page, start, end);
			return {
				start,
				end,
				before,
				match,
				after,
				support: support.map(({ engine, start, end }) => {
					const reading = inputs.get(engine);
					assert(reading);
					return {
						engine,
						start,
						end,
						text: end - start > 512 ? null : reading.slice(start, end),
					};
				}),
			};
		});
		return {
			...citation,
			...analysis,
			total: gaps.length,
			items,
			next: end < gaps.length ? end : null,
		};
	},
);
