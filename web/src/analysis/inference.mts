import { EmbeddedPages } from "../embedded-pages.mts";
import type { Page } from "./corpus.mts";
import { AnalysisError, atStage } from "./problems.mts";
import { type Ranking, semantic } from "./semantic.mts";
import { lookup } from "./vectors.mts";

async function question(model: string, query: string) {
	const { embedQuestion, loadModel } = await import("../embedding.mts");
	return embedQuestion(await loadModel(model, 2), query);
}
interface Settings {
	ranking?: Ranking;
	index?: string;
	model?: string;
}
export async function infer(
	pages: Page[],
	query: string,
	skip: number,
	take: number,
	{ index, model, ranking = "hybrid" }: Settings,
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
	const analysis = {
		...coverage,
		model: "multilingual-e5-small",
		ranking,
		filtered: ranking === "hybrid",
		method:
			ranking === "nearest"
				? "unfiltered similarity"
				: "similarity and shared words",
	};
	if (!indexed.length) return { analysis, total: 0, next: null, hits: [] };
	const vector = await atStage("model", () => embed(model, query));
	return { ...semantic(indexed, query, vector, skip, take, ranking), analysis };
}
