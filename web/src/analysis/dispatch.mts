import { annotationHits } from "./annotation-hits.mts";
import { annotationPairs } from "./annotation-pairs.mts";
import { approximate } from "./approximate-passages.mts";
import { batch } from "./batch.mts";
import { listBooks, page } from "./catalog.mts";
import { compareOcr } from "./compare-ocr.mts";
import { contexts } from "./context-variants.mts";
import { eraTimeline } from "./era-timeline.mts";
import {
	findPassages,
	followSequence,
	lemmaSearch,
	morphology,
	nearbyTerms,
	sequences,
	wordForms,
} from "./language.mts";
import { lineGapCandidates } from "./line-gap-candidates.mts";
import { lineOrderCandidates } from "./line-order-candidates.mts";
import { contrast, frequency, pairs } from "./metrics.mts";
import { nameCandidates, nameMentions, namePairs } from "./name-tools.mts";
import { ocrGaps } from "./ocr-gaps.mts";
import { ocrLineDifferences } from "./ocr-line-differences.mts";
import { phraseRuns } from "./phrase-runs.mts";
import { encodeResult, guarded, problem } from "./problems.mts";
import { readingAlternatives } from "./reading-alternatives.mts";
import { readingExamples } from "./reading-examples.mts";
import {
	changedQuotations,
	changes,
	compareMarks,
	dates,
	digitsInKana,
	eachIssue,
	issues,
	locateMarks,
	patterns,
	repeated,
	spans,
	traceQuotations,
	traceRuns,
} from "./review.mts";
import { revisionCandidates } from "./revision-candidates.mts";
import {
	find,
	forms,
	rankPages,
	semanticSearch,
	similarPages,
} from "./search.mts";
import { substitutionCandidates } from "./substitution-candidates.mts";
import { tableEntries } from "./table-entries.mts";
import { tableFieldMatches } from "./table-field-matches.mts";
import { tableGroups } from "./table-groups.mts";
import { tableOverlap } from "./table-overlap.mts";
import { tablePatterns } from "./table-patterns.mts";
import { tableRatios } from "./table-ratios.mts";
import { tableRows } from "./table-rows.mts";
import { tableSummary } from "./table-summary.mts";
import { tableTotals } from "./table-totals.mts";
import { timelineEntries } from "./timeline-entries.mts";
import { timelineOverlap } from "./timeline-overlap.mts";
import type { Source } from "./tool.mts";

const analyses = [
	listBooks,
	page,
	compareOcr,
	ocrGaps,
	ocrLineDifferences,
	lineOrderCandidates,
	lineGapCandidates,
	find,
	approximate,
	forms,
	rankPages,
	semanticSearch,
	similarPages,
	frequency,
	pairs,
	contrast,
	repeated,
	traceRuns,
	phraseRuns,
	issues,
	eachIssue,
	traceQuotations,
	changedQuotations,
	changes,
	spans,
	patterns,
	revisionCandidates,
	substitutionCandidates,
	digitsInKana,
	compareMarks,
	locateMarks,
	contexts,
	readingAlternatives,
	readingExamples,
	annotationHits,
	annotationPairs,
	dates,
	tableEntries,
	tableFieldMatches,
	tableGroups,
	tablePatterns,
	tableRatios,
	tableRows,
	tableSummary,
	tableOverlap,
	tableTotals,
	eraTimeline,
	timelineEntries,
	timelineOverlap,
	morphology,
	lemmaSearch,
	wordForms,
	nearbyTerms,
	findPassages,
	sequences,
	followSequence,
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
		return { ok: true, text: encodeResult(result) };
	} catch (error) {
		return { ok: false, text: problem(error) };
	}
}
