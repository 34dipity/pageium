import { existsSync } from "node:fs";
import { getPriority, setPriority } from "node:os";
import { type Embed, embedPassage, loadModel } from "../embedding.mts";
import { collect } from "./corpus.mts";
import { Library } from "./library.mts";
import { AnalysisError, atStage, guarded, problem } from "./problems.mts";
import { saveIndex } from "./save-index.mts";

async function build(
	address: string,
	destination: string,
	previous: string | undefined,
	model: string,
) {
	if (getPriority() < 10) setPriority(10);
	const source = guarded(new Library(address));
	const { pages, coverage } = await collect(
		source,
		undefined,
		new AbortController().signal,
	);
	let run: Embed | undefined;
	const embed = (passage: string) =>
		atStage("model", async () => {
			run ??= await loadModel(model, 2);
			return embedPassage(run, passage);
		});
	const counts = await saveIndex(destination, previous, pages, embed);
	const { books, missing, empty } = coverage;
	process.stdout.write(
		`${JSON.stringify({
			books,
			missing: missing.length,
			pages: pages.length,
			empty,
			...counts,
		})}\n`,
	);
}

const [address, destination, previous, ...extra] = process.argv.slice(2);
const model = process.env.PAGEIUM_ANALYSIS_MODEL;
if (!address || !destination || !model || extra.length) {
	process.stderr.write(
		"Set PAGEIUM_ANALYSIS_MODEL and supply a library URL, an unused destination and an optional previous index.\n",
	);
	process.exitCode = 2;
} else if (existsSync(destination)) {
	process.stderr.write(
		"The destination already exists. Choose an unused path.\n",
	);
	process.exitCode = 1;
} else {
	try {
		await build(address, destination, previous, model);
	} catch (error) {
		const message =
			error instanceof AnalysisError
				? problem(error)
				: "Check the library address, unused destination and previous index.";
		process.stderr.write(`${message}\n`);
		process.exitCode = 1;
	}
}
