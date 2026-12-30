import type { ShelfLocation } from "./location";

export interface Position {
	page: number;
	total: number;
}

export interface Sheet {
	part: number;
	page: number;
	citation: number;
	frame?: number;
}

export interface Book {
	id: string;
	title: string;
	folder: string;
	folder_id: string;
	progress: Position | null;
	duplicate_title: boolean;
	sheets?: Sheet[];
	text_only?: boolean;
}

type Pending = { status: "scanning" } | { status: "unavailable" };

export interface FolderLink {
	id: string;
	name: string;
}

interface Directory {
	path: FolderLink[];
	folders: FolderLink[];
	total_folders: number;
	resume: Book | null;
}

export type Library =
	| Pending
	| { status: "missing" }
	| {
			status: "ready";
			managed: boolean;
			books: Book[];
			directory: Directory;
			recent: string | null;
			revision: string;
			page: number;
			pages: number;
			total: number;
	  };

type BookLookup = Pending | { status: "ready"; book: Book };

export function isBookId(value: unknown): value is string {
	return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function isObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPage(value: unknown): value is number {
	return isCount(value) && value > 0;
}

function isCount(value: unknown): value is number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isPosition(value: unknown): value is Position {
	return (
		isObject(value) &&
		isPage(value.page) &&
		isPage(value.total) &&
		value.page <= value.total
	);
}

function isSheet(value: unknown): value is Sheet {
	return (
		isObject(value) &&
		isPage(value.part) &&
		isPage(value.page) &&
		isPage(value.citation) &&
		(value.frame === undefined || isPage(value.frame))
	);
}

function isBook(value: unknown): value is Book {
	return (
		isObject(value) &&
		isBookId(value.id) &&
		typeof value.title === "string" &&
		typeof value.folder === "string" &&
		(value.folder_id === "" || isBookId(value.folder_id)) &&
		typeof value.duplicate_title === "boolean" &&
		(value.text_only === undefined || typeof value.text_only === "boolean") &&
		(value.sheets === undefined ||
			(!value.text_only &&
				Array.isArray(value.sheets) &&
				value.sheets.length > 0 &&
				value.sheets.length <= 100_000 &&
				value.sheets.every(isSheet) &&
				new Set(value.sheets.map((sheet) => sheet.citation)).size ===
					value.sheets.length)) &&
		(value.progress === null ||
			(isPosition(value.progress) &&
				!value.text_only &&
				(!value.sheets || value.sheets.length === value.progress.total)))
	);
}

function isFolder(value: unknown): value is FolderLink {
	return (
		isObject(value) && isBookId(value.id) && typeof value.name === "string"
	);
}

function isDirectory(value: unknown): value is Directory {
	return (
		isObject(value) &&
		Array.isArray(value.path) &&
		value.path.every(isFolder) &&
		Array.isArray(value.folders) &&
		value.folders.every(isFolder) &&
		isCount(value.total_folders) &&
		(value.resume === null || isBook(value.resume))
	);
}

function parseLibrary(value: unknown): Library {
	if (!isObject(value)) {
		throw new Error("Invalid library response");
	}
	if (value.status === "scanning" || value.status === "unavailable") {
		return { status: value.status };
	}
	if (
		value.status === "ready" &&
		Array.isArray(value.books) &&
		value.books.every(isBook) &&
		isDirectory(value.directory) &&
		isPage(value.page) &&
		isPage(value.pages) &&
		value.page <= value.pages &&
		isCount(value.total) &&
		isBookId(value.revision) &&
		(value.recent === null || isBookId(value.recent))
	) {
		return {
			status: "ready",
			managed: value.managed === true,
			books: value.books,
			directory: value.directory,
			recent: value.recent,
			revision: value.revision,
			page: value.page,
			pages: value.pages,
			total: value.total,
		};
	}
	throw new Error("Invalid library response");
}

export async function getLibrary(
	page: number,
	{ folder, query }: ShelfLocation,
	signal: AbortSignal,
	pin?: string,
): Promise<Library> {
	const filter = new URLSearchParams({ page: String(page), folder });
	if (query) filter.set("q", query);
	if (pin !== undefined) filter.set("pin", pin);
	const response = await fetch(`./api/library?${filter}`, { signal });
	if (response.status === 404 && folder) return { status: "missing" };
	if (!response.ok) {
		throw new Error("Library unavailable");
	}
	const value: unknown = await response.json();
	return parseLibrary(value);
}

export interface PassageHit {
	book: string;
	title: string;
	folder: string;
	page: number;
	before: string;
	match: string;
	after: string;
}

export interface Passages {
	hits: PassageHit[];
	page: number;
	pages: number;
	total: number;
	related: boolean;
	searched: number;
	books: number;
}

function isPassageHit(value: unknown): value is PassageHit {
	return (
		isObject(value) &&
		isBookId(value.book) &&
		isPage(value.page) &&
		[value.title, value.folder, value.before, value.match, value.after].every(
			(text) => typeof text === "string",
		)
	);
}

function isPassages(value: unknown): value is Passages {
	return (
		isObject(value) &&
		Array.isArray(value.hits) &&
		value.hits.every(isPassageHit) &&
		isPage(value.page) &&
		isPage(value.pages) &&
		isCount(value.total) &&
		typeof value.related === "boolean" &&
		isCount(value.searched) &&
		isCount(value.books)
	);
}

type Suggest = (
	query: string,
	scope: unknown,
	signal: AbortSignal,
) => Promise<unknown>;
const rankPages: Suggest = async (query, scope, signal) => {
	const path = new URL("./reader-assets/search.js", document.baseURI);
	const host: { related: Suggest } = await import(path.href);
	signal.throwIfAborted();
	return host.related(query, scope, signal);
};

export async function getPassages(
	page: number,
	{ folder, query }: ShelfLocation,
	signal: AbortSignal,
	suggest: Suggest = rankPages,
): Promise<Passages> {
	const filter = new URLSearchParams({ q: query, folder, page: String(page) });
	const response = await fetch(`./api/library/passages?${filter}`, { signal });
	if (!response.ok) throw new Error("Library text unavailable");
	const value: unknown = await response.json();
	if (!isPassages(value)) throw new Error("Invalid library text response");
	if (
		page === 1 &&
		!value.total &&
		!value.hits.length &&
		"suggest" in value &&
		isObject(value.suggest)
	) {
		try {
			const hits = await suggest(query, value.suggest, signal);
			signal.throwIfAborted();
			if (Array.isArray(hits) && hits.length && hits.every(isPassageHit))
				return { ...value, hits, related: true, total: hits.length };
		} catch {
			signal.throwIfAborted();
		}
	}
	return value;
}

export async function rescanLibrary(): Promise<void> {
	const response = await fetch("./api/library/scan", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: "null",
	});
	if (response.status !== 204) throw new Error("Library scan failed");
}

export function bookUrl(id: string): string {
	return `./api/books/${encodeURIComponent(id)}`;
}

export interface PageText {
	pages: string[];
	version?: string;
	citations?: number[];
	originals?: Record<string, string>;
}

export async function getPageText(
	id: string,
	expected: number | number[] | undefined,
	version: string,
	signal: AbortSignal,
): Promise<PageText | null> {
	try {
		const response = await fetch(`${bookUrl(id)}/text`, {
			signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
		});
		if (!response.ok || !response.body) return null;
		const local = typeof expected === "number";
		const mime = response.headers.get("content-type")?.split(";")[0];
		if (mime !== (local ? "application/gzip" : "application/json")) return null;
		const json = local
			? new Response(response.body.pipeThrough(new DecompressionStream("gzip")))
			: response;
		const value: unknown = await json.json();
		if (!isObject(value)) return null;
		const { pages, citations, originals } = value;
		if (
			!Array.isArray(pages) ||
			!pages.length ||
			!pages.every((p: unknown) => typeof p === "string")
		)
			return null;
		if (local) {
			if (
				pages.length !== expected ||
				value.version !== version ||
				citations !== undefined
			)
				return null;
		} else if (
			value.version !== undefined ||
			!Array.isArray(citations) ||
			citations.length !== pages.length ||
			!citations.every(isPage) ||
			new Set(citations).size !== pages.length ||
			(expected &&
				(expected.length !== pages.length ||
					!expected.every((id, i) => citations[i] === id)))
		)
			return null;
		if (
			originals !== undefined &&
			(!isObject(originals) ||
				!Object.entries(originals).every(
					([key, text]) =>
						/^[1-9]\d*$/.test(key) &&
						Number(key) <= pages.length &&
						typeof text === "string",
				))
		)
			return null;
		return value as unknown as PageText;
	} catch {
		return null;
	}
}

interface Match {
	start: number;
	length: number;
}

export function transcript(
	text: PageText,
	page: number,
	selection: Match | null,
) {
	const raw = text.pages[page - 1];
	if (raw === undefined) return null;
	let start = raw.length,
		end = raw.length;
	if (selection) {
		let offset = 0;
		for (let i = 0; i < raw.length; i++) {
			if (raw[i] === "\n") continue;
			if (offset === selection.start) start = i;
			if (++offset === selection.start + selection.length) {
				end = i + 1;
				break;
			}
		}
	}
	return {
		before: raw.slice(0, start),
		match: raw.slice(start, end),
		after: raw.slice(end),
		original: text.originals?.[page],
		citation: text.citations?.[page - 1],
	};
}

export class TextUnavailable extends Error {
	constructor() {
		super("Text unavailable");
		this.name = "TextUnavailable";
	}
}
export async function openTranscript(
	id: string,
	signal: AbortSignal,
	requested = 1,
) {
	const text = await getPageText(id, undefined, "", signal);
	if (!text?.citations) throw new TextUnavailable();
	return {
		total: text.pages.length,
		first: Math.max(1, Math.min(requested, text.pages.length)),
		page(page: number, find: string) {
			const query = find.replaceAll("\n", "");
			const start = query
				? (text.pages[page - 1]?.replaceAll("\n", "").indexOf(query) ?? -1)
				: -1;
			return transcript(
				text,
				page,
				start < 0 ? null : { start, length: query.length },
			);
		},
	};
}

export class ReadingRequest {
	#key = "";
	#controller: AbortController | undefined;
	begin(page: number, match: Match | null) {
		const key = `${page}:${match?.start}:${match?.length}`;
		if (this.#key === key) return null;
		this.close();
		this.#key = key;
		this.#controller = new AbortController();
		return this.#controller.signal;
	}
	close() {
		this.#key = "";
		this.#controller?.abort();
	}
}

export async function readPage(
	page: number,
	load: () => Promise<PageText | null>,
	fromPDF: () => Promise<unknown[]>,
	signal: AbortSignal,
	match: (Match & { text: PageText | null }) | null = null,
) {
	const text = match ? match.text : await load();
	signal.throwIfAborted();
	if (text) {
		const reading = transcript(text, page, match);
		if (!reading) throw new Error("Missing page");
		return reading;
	}
	const items = await fromPDF();
	signal.throwIfAborted();
	const before = items
		.map((item) =>
			isObject(item) && typeof item.str === "string"
				? item.str + (item.hasEOL ? "\n" : "")
				: "",
		)
		.join("");
	const reading = transcript({ pages: [before] }, 1, match);
	if (!reading) throw new Error("Missing page");
	return reading;
}

export function sourceMatch(
	text: PageText | null,
	page: number,
	match: Match,
): Match | null {
	if (text?.citations) return null;
	const source = text?.originals?.[page];
	const reviewed = text?.pages[page - 1];
	if (source === undefined || reviewed === undefined) return match;
	const before = source.replaceAll("\n", "");
	const after = reviewed.replaceAll("\n", "");
	const { start, length } = match;
	const end = start + length;
	if (start < 0 || length < 1 || end > after.length) return null;
	if (before.startsWith(after.slice(0, end))) return match;
	if (before.endsWith(after.slice(start)))
		return { start: start + before.length - after.length, length };
	const phrase = after.slice(start, end);
	const offset = before.indexOf(phrase);
	if (offset >= 0) {
		if (
			offset !== before.lastIndexOf(phrase) ||
			start !== after.indexOf(phrase) ||
			start !== after.lastIndexOf(phrase)
		)
			return null;
		return { start: offset, length };
	}
	if (
		before.length === after.length &&
		before.startsWith(after.slice(0, start)) &&
		before.endsWith(after.slice(end))
	)
		return match;
	return null;
}

export function bookText(
	id: string,
	expected: number | number[],
	version: string,
	signal: AbortSignal,
) {
	let pending: Promise<PageText | null> | undefined;
	return () =>
		(pending ??= getPageText(id, expected, version, signal).then((text) => {
			if (!text) {
				pending = undefined;
				if (Array.isArray(expected)) throw new Error("Volume text unavailable");
			}
			return text;
		}));
}

export function pdfUrl(id: string, part?: number): string {
	if (part === undefined) return `${bookUrl(id)}/pdf`;
	if (!isPage(part)) throw new Error("Invalid file part");
	return `${bookUrl(id)}/parts/${part}`;
}

export function canPreview(
	book: Pick<Book, "sheets" | "text_only">,
	page: number,
) {
	return !book.text_only && (!book.sheets || page === 1);
}

export function previewUrl(id: string, page: number): string {
	return `${bookUrl(id)}/preview/${page}`;
}

export async function getBook(
	id: string,
	signal: AbortSignal,
): Promise<BookLookup> {
	const response = await fetch(bookUrl(id), { signal });
	if (response.status === 404) return { status: "unavailable" };
	if (!response.ok) throw new Error("Book unavailable");
	const value: unknown = await response.json();
	if (isObject(value)) {
		if (value.status === "scanning" || value.status === "unavailable") {
			return { status: value.status };
		}
		if (
			value.status === "ready" &&
			isBook(value.book) &&
			value.book.id === id
		) {
			return { status: "ready", book: value.book };
		}
	}
	throw new Error("Invalid book response");
}

export async function savePosition(
	id: string,
	position: Position,
	sheets?: readonly Sheet[],
): Promise<void> {
	const citation = sheets?.[position.page - 1]?.citation;
	if (sheets && (sheets.length !== position.total || !citation))
		throw new Error("Missing page citation");
	const response = await fetch(`${bookUrl(id)}/progress`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ ...position, citation }),
		keepalive: true,
		signal: AbortSignal.timeout(5000),
	});
	if (!response.ok) {
		throw new Error("Reading position unavailable");
	}
}

export function folderLabel(
	book: Pick<Book, "folder_id" | "folder" | "duplicate_title">,
	location: ShelfLocation,
): string | null {
	if (
		book.duplicate_title ||
		(location.query.trim() && book.folder_id !== location.folder)
	)
		return book.folder || "Books folder";
	return null;
}

export function positionLabel({ page, total }: Position): string {
	return `Page ${page} of ${total}`;
}

interface Part<Page> {
	promise: Promise<{ getPage(page: number): Promise<Page> }>;
	destroy(): Promise<void>;
}

export class Volume<Page> {
	readonly sheets: readonly Sheet[];
	readonly #open: (part: number) => Part<Page>;
	readonly #parts = new Map<number, Part<Page>>();
	#closed = false;

	constructor(sheets: readonly Sheet[], open: (part: number) => Part<Page>) {
		this.sheets = sheets;
		this.#open = open;
	}

	get numPages() {
		return this.sheets.length;
	}

	get pagesMapper() {
		return { pagesNumber: this.numPages };
	}

	get sections() {
		const ranges: { first: number; last: number }[] = [];
		for (const [index, sheet] of this.sheets.entries()) {
			const current = ranges.at(-1);
			if (current && this.sheets[index - 1]?.part === sheet.part)
				current.last = index + 1;
			else ranges.push({ first: index + 1, last: index + 1 });
		}
		return ranges;
	}

	async getPage(number: number): Promise<Page> {
		const sheet = this.sheets[number - 1];
		if (this.#closed || !sheet) throw new Error("Page unavailable");
		const { part, page } = sheet;
		let task = this.#parts.get(part);
		if (!task) {
			task = this.#open(part);
			this.#parts.set(part, task);
		}
		try {
			const pdf = await task.promise;
			if (this.#closed) throw new Error("Book closed");
			return pdf.getPage(page);
		} catch (error) {
			if (this.#parts.get(part) === task) {
				this.#parts.delete(part);
				await task.destroy().catch(() => {});
			}
			throw error;
		}
	}

	async destroy(): Promise<void> {
		this.#closed = true;
		const tasks = Array.from(this.#parts.values());
		this.#parts.clear();
		await Promise.allSettled(tasks.map((task) => task.destroy()));
	}
}
