import assert from "node:assert/strict";
import { isBookId, type PageText } from "../api.ts";
import { isRecord, isStrings } from "../prepared-text.mts";
import { AnalysisError } from "./problems.mts";

function requireData(valid: boolean): asserts valid {
	if (!valid) throw new AnalysisError("invalid");
}

export async function readData(
	response: Response,
	limit: number,
): Promise<unknown> {
	const { body } = response;
	const mime = response.headers.get("content-type")?.split(";")[0];
	if (!response.ok) {
		await body?.cancel();
		throw new Error("Library data unavailable");
	}
	if (!body || (mime !== "application/json" && mime !== "application/gzip")) {
		await body?.cancel();
		throw new AnalysisError("invalid");
	}
	const reader = (
		mime === "application/gzip"
			? body.pipeThrough(new DecompressionStream("gzip"))
			: body
	).getReader();
	const decode = new TextDecoder("utf-8", { fatal: true });
	let json = "";
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			limit -= value.byteLength;
			if (limit < 0) throw new AnalysisError("payload");
			json += decode.decode(value, { stream: true });
		}
		return JSON.parse(json + decode.decode());
	} catch (error) {
		if (error instanceof SyntaxError || error instanceof TypeError)
			throw new AnalysisError("invalid");
		throw error;
	} finally {
		await reader.cancel();
	}
}

const validPage = (text: string) =>
	text.length <= 262144 && !/\p{Cs}/u.test(text);

export interface Title {
	id: string;
	title: string;
	folder: string;
}

export class Library {
	readonly base: string;

	constructor(address: string) {
		const url = new URL(address);
		const local = ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
		assert(url.protocol === "https:" || (local && url.protocol === "http:"));
		assert(!url.username && !url.password && !/[?#]/.test(url.href));
		if (!url.pathname.endsWith("/")) url.pathname += "/";
		this.base = url.href;
	}

	#get(path: string, signal: AbortSignal) {
		return fetch(new URL(`api/${path}`, this.base), {
			signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
			redirect: "error",
			credentials: "omit",
			cache: "no-store",
		});
	}

	async text(id: string, signal: AbortSignal): Promise<PageText | null> {
		assert(isBookId(id));
		const response = await this.#get(`books/${id}/text`, signal);
		if (response.status === 404) {
			await response.body?.cancel();
			return null;
		}
		const value = await readData(response, 32 * 1024 * 1024);
		requireData(isRecord(value) && isStrings(value.pages));
		const { pages, citations, originals } = value;
		requireData(
			pages.length > 0 && pages.length <= 100000 && pages.every(validPage),
		);
		const result: PageText = { pages };
		if (
			response.headers.get("content-type")?.split(";")[0] === "application/gzip"
		) {
			requireData(typeof value.version === "string" && !("citations" in value));
		} else {
			requireData(!("version" in value) && Array.isArray(citations));
			requireData(
				citations.length === pages.length &&
					new Set(citations).size === pages.length,
			);
			requireData(citations.every((n) => Number.isSafeInteger(n) && n > 0));
			result.citations = citations;
		}
		if (originals !== undefined) {
			requireData(isRecord(originals));
			result.originals = {};
			for (const [page, source] of Object.entries(originals)) {
				requireData(
					/^[1-9]\d*$/.test(page) &&
						Number(page) <= pages.length &&
						typeof source === "string" &&
						validPage(source),
				);
				result.originals[page] = source;
			}
		}
		return result;
	}

	async books(signal: AbortSignal): Promise<Title[]> {
		const response = await this.#get("library", signal);
		const data = await readData(response, 4 * 1024 * 1024);
		if (
			isRecord(data) &&
			(data.status === "scanning" || data.status === "unavailable")
		)
			throw new AnalysisError(data.status);
		requireData(
			isRecord(data) && data.status === "ready" && Array.isArray(data.books),
		);
		const seen = new Set<string>();
		return data.books.map((value: unknown) => {
			requireData(isRecord(value));
			const { id, title, folder } = value;
			requireData(isBookId(id) && !seen.has(id));
			requireData(typeof title === "string" && typeof folder === "string");
			seen.add(id);
			return { id, title, folder };
		});
	}
}
