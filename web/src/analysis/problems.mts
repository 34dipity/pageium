import { InputError, type Source } from "./tool.mts";

const messages = {
	tableLines:
		"A field analysis supports up to 8,192 lines. Select fewer pages.",
	output: "The result exceeds 64 KiB. Reduce take, size or the book selection.",
	settings:
		"Set the local model and vector index settings before a semantic search.",
	index: "Could not read valid page vectors. Check the local index.",
	model:
		"Could not run the local language model. Check the model files and runtime.",
	scanning: "The catalog scan is in progress. Retry after it finishes.",
	unavailable: "The catalog is unavailable. Check the library and try again.",
	dictionary:
		"Could not load the Japanese dictionary. Check the local installation.",
	comparisonLines:
		"A comparison supports up to 512 lines per reading. Choose a shorter page.",
	comparison:
		"A comparison supports up to 64 KiB of UTF-8 per page. Select a shorter page.",
	longPage:
		"Dictionary analysis supports up to 64 KiB of UTF-8 per page. Select shorter pages or use concordance.",
	missing:
		"The selection includes a book outside the visible catalog. Refresh list_books.",
	page: "The requested page has no available text. Check the page number and coverage.",
	original: "The page has no separate imported reading. Use the current text.",
	boundary:
		"Start at a character boundary within the page or use the next offset.",
	size: "Increase size to include the first complete character.",
	timeline:
		"A comparison supports up to 50,000 distinct dates. Filter by year or select fewer pages.",
	scope: "The selection exceeds the analysis limit. Choose fewer books.",
	invalid:
		"The library returned invalid data. Check the reader version and address.",
	payload:
		"The library response exceeds the size limit. Check the catalog or book size.",
	catalog: "Could not read the catalog. Check the library address and access.",
	text: "Could not read the book text. Refresh the catalog and check access.",
};
type Stage = keyof typeof messages;
export class AnalysisError extends Error {
	readonly stage: Stage;
	constructor(stage: Stage) {
		super(messages[stage]);
		this.stage = stage;
	}
}

export async function atStage<T>(stage: Stage, run: () => Promise<T>) {
	try {
		return await run();
	} catch (error) {
		if (error instanceof AnalysisError || error instanceof InputError)
			throw error;
		throw new AnalysisError(stage);
	}
}

export function guarded(source: Source): Source {
	return {
		base: source.base,
		books: (signal) => atStage("catalog", () => source.books(signal)),
		text: (id, signal) => atStage("text", () => source.text(id, signal)),
	};
}

export function problem(error: unknown) {
	if (error instanceof InputError) return "Check the tool arguments.";
	if (error instanceof AnalysisError) return messages[error.stage];
	return "Analysis failed. Try fewer books or pages.";
}

export function encodeResult(result: object) {
	const text = JSON.stringify(result);
	if (Buffer.byteLength(text) > 65536) throw new AnalysisError("output");
	return text;
}
