import { closeSync, openSync } from "node:fs";
import { resolve } from "node:path";
import { EmbeddedPages } from "../embedded-pages.mts";
import type { Embed } from "../embedding.mts";
import type { Page } from "./corpus.mts";
import { prepare } from "./prepare-vectors.mts";

export async function saveIndex(
	destination: string,
	previous: string | undefined,
	pages: Page[],
	embed: Embed,
) {
	const path = resolve(destination);
	const source = previous
		? new EmbeddedPages(resolve(previous), true)
		: undefined;
	try {
		closeSync(openSync(path, "wx", 0o600));
		const target = new EmbeddedPages(path, false);
		try {
			return await prepare(pages, target, source, embed);
		} finally {
			target.close();
		}
	} finally {
		source?.close();
	}
}
