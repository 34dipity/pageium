import { InputError, type Source } from "./tool.mts";

const messages = {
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
