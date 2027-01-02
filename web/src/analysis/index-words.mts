import { existsSync } from "node:fs";
import { getPriority, setPriority } from "node:os";
import { collect } from "./corpus.mts";
import { Library } from "./library.mts";
import { prepareWords } from "./prepare-words.mts";
import { AnalysisError, guarded, problem } from "./problems.mts";
import { saveWords } from "./save-words.mts";

async function build(address: string, path: string) {
	if (getPriority() < 10) setPriority(10);
	const source = guarded(new Library(address));
	const { pages, coverage } = await collect(
		source,
		undefined,
		new AbortController().signal,
	);
	const data = prepareWords(pages, process.env.PAGEIUM_ANALYSIS_WORDS);
	saveWords(path, data);
	const { books, missing, empty } = coverage;
	process.stdout.write(
		`${JSON.stringify({ books, missing: missing.length, pages: pages.length, empty, distinct: data.rows.size, tokens: data.tokens, reused: data.reused, analyzed: data.rows.size - data.reused })}\n`,
	);
}
const [address, destination, ...extra] = process.argv.slice(2);
if (!address || !destination || extra.length) {
	process.stderr.write(
		"Supply a library URL and an unused destination for word analysis.\n",
	);
	process.exitCode = 2;
} else if (existsSync(destination)) {
	process.stderr.write(
		"The destination already exists. Choose an unused path.\n",
	);
	process.exitCode = 1;
} else {
	try {
		await build(address, destination);
	} catch (error) {
		const message =
			error instanceof AnalysisError
				? problem(error)
				: "Check the library address, the number of words and the unused destination.";
		process.stderr.write(`${message}\n`);
		process.exitCode = 1;
	}
}
