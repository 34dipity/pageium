import { listBooks, page } from "./catalog.mts";
import { contexts } from "./context-variants.mts";
import {
	lemmaSearch,
	morphology,
	nearbyTerms,
	wordForms,
} from "./language.mts";
import { contrast, frequency, pairs } from "./metrics.mts";
import { changes, issues, repeated } from "./review.mts";
import { find, forms, rankPages, similarPages } from "./search.mts";
import { InputError, type Source } from "./tool.mts";

const tools = [
	listBooks,
	page,
	find,
	forms,
	rankPages,
	similarPages,
	frequency,
	pairs,
	contrast,
	repeated,
	issues,
	changes,
	contexts,
	morphology,
	lemmaSearch,
	wordForms,
	nearbyTerms,
];
export const definitions = tools.map((t) => t.info);
export interface ResponseText {
	ok: boolean;
	text: string;
}

export async function execute(
	name: string,
	args: unknown,
	source: Source,
	signal: AbortSignal,
): Promise<ResponseText> {
	const tool = tools.find((t) => t.info.name === name);
	if (!tool) return { ok: false, text: "Unknown tool." };
	try {
		const result = await tool.run(args, source, signal);
		const text = JSON.stringify(result);
		if (Buffer.byteLength(text) > 65536)
			return {
				ok: false,
				text: "The result exceeds 64 KiB. Reduce take, size or the book selection.",
			};
		return { ok: true, text };
	} catch (error) {
		return {
			ok: false,
			text:
				error instanceof InputError
					? "Check the tool arguments."
					: "Check the library and the selected books or pages. Try a smaller selection.",
		};
	}
}
