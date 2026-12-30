import assert from "node:assert/strict";
import { isBookId } from "../api.ts";
import { isRecord } from "../prepared-text.mts";

export async function readData(
	response: Response,
	limit: number,
): Promise<unknown> {
	const { body } = response;
	const mime = response.headers.get("content-type")?.split(";")[0];
	if (
		!response.ok ||
		!body ||
		(mime !== "application/json" && mime !== "application/gzip")
	) {
		await body?.cancel();
		throw new Error("Library data unavailable");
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
			if (limit < 0) throw new Error("Library response too large");
			json += decode.decode(value, { stream: true });
		}
		return JSON.parse(json + decode.decode());
	} finally {
		await reader.cancel();
	}
}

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

	async books(signal: AbortSignal): Promise<Title[]> {
		const response = await this.#get("library", signal);
		const data = await readData(response, 4 * 1024 * 1024);
		assert(
			isRecord(data) && data.status === "ready" && Array.isArray(data.books),
		);
		const seen = new Set<string>();
		return data.books.map((value: unknown) => {
			assert(isRecord(value));
			const { id, title, folder } = value;
			assert(isBookId(id) && !seen.has(id));
			assert(typeof title === "string" && typeof folder === "string");
			seen.add(id);
			return { id, title, folder };
		});
	}
}
