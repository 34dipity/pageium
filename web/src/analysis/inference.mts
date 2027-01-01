import { EmbeddedPages } from "../embedded-pages.mts";
import { fold } from "../page-text.mts";
import type { Page } from "./corpus.mts";
import { AnalysisError, atStage } from "./problems.mts";
import { type Ranking, semantic } from "./semantic.mts";
import { type Indexed, lookup } from "./vectors.mts";

async function question(model: string, query: string) {
	const { embedQuestion, loadModel } = await import("../embedding.mts");
	return embedQuestion(await loadModel(model, 2), query);
}
function matchingPassages(indexed: Indexed[], required: string) {
	let pages = 0,
		passages = 0;
	for (const page of indexed) {
		const before = passages;
		for (const { folded } of page.passages)
			if (folded.includes(required)) passages++;
		if (passages > before) pages++;
	}
	return { pages, passages };
}
interface Settings {
	contains?: string;
	ranking?: Ranking;
	index?: string;
	model?: string;
}
export async function infer(
	pages: Page[],
	query: string,
	skip: number,
	take: number,
	{ index, model, contains, ranking = "hybrid" }: Settings,
	embed = question,
) {
	if (!index || !model) throw new AnalysisError("settings");
	const { indexed, coverage } = await atStage("index", async () => {
		const db = new EmbeddedPages(index, true);
		try {
			return lookup(pages, db);
		} finally {
			db.close();
		}
	});
	const required = contains && fold(contains);
	const matching = required ? matchingPassages(indexed, required) : undefined;
	const method = required
		? "similarity in matching passages"
		: "unfiltered similarity";
	const analysis = {
		...(matching ? { matching } : {}),
		...coverage,
		model: "multilingual-e5-small",
		ranking,
		filtered: ranking === "hybrid",
		method: ranking === "nearest" ? method : "similarity and shared words",
	};
	if (!indexed.length || matching?.pages === 0)
		return { analysis, total: 0, next: null, hits: [] };
	const vector = await atStage("model", () => embed(model, query));
	return {
		...semantic(indexed, query, vector, skip, take, ranking, required),
		analysis,
	};
}
