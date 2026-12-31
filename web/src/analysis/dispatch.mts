import { batch } from "./batch.mts";
import { listBooks, page } from "./catalog.mts";
import { contexts } from "./context-variants.mts";
import {
	findPassages,
	lemmaSearch,
	morphology,
	nearbyTerms,
	wordForms,
} from "./language.mts";
import { contrast, frequency, pairs } from "./metrics.mts";
import { nameCandidates, nameMentions, namePairs } from "./name-tools.mts";
import { guarded, problem } from "./problems.mts";
import {
	changes,
	compareMarks,
	digitsInKana,
	eachIssue,
	issues,
	locateMarks,
	patterns,
	repeated,
	spans,
} from "./review.mts";
import {
	find,
	forms,
	rankPages,
	semanticSearch,
	similarPages,
} from "./search.mts";
import type { Source } from "./tool.mts";

const analyses = [
	listBooks,
	page,
	find,
	forms,
	rankPages,
	semanticSearch,
	similarPages,
	frequency,
	pairs,
	contrast,
	repeated,
	issues,
	eachIssue,
	changes,
	spans,
	patterns,
	digitsInKana,
	compareMarks,
	locateMarks,
	contexts,
	morphology,
	lemmaSearch,
	wordForms,
	nearbyTerms,
	findPassages,
	nameCandidates,
	nameMentions,
	namePairs,
];
const tools = [...analyses, batch(analyses)];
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
		const result = await tool.run(args, guarded(source), signal);
		const text = JSON.stringify(result);
		if (Buffer.byteLength(text) > 65536)
			return {
				ok: false,
				text: "The result exceeds 64 KiB. Reduce take, size or the book selection.",
			};
		return { ok: true, text };
	} catch (error) {
		return { ok: false, text: problem(error) };
	}
}
