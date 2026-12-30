import assert from "node:assert/strict";
import {
	type Token,
	type Tokenizer,
	TokenizerBuilder,
} from "lindera-wasm-ipadic-nodejs";
import { clusters } from "./pages.mts";

function details(token: Token, unknown: boolean) {
	const detail = (index: number) => {
		const value = unknown ? undefined : token.getDetail(index);
		return value && value !== "*" ? value : null;
	};
	return {
		part: detail(0),
		subtype: detail(1),
		subtype2: detail(2),
		subtype3: detail(3),
		conjugation: detail(4),
		form: detail(5),
		lemma: detail(6),
		reading: detail(7),
	};
}
interface Dictionary {
	tokenizer: Tokenizer;
	entries: Map<number, ReturnType<typeof details>>;
}
function build() {
	const b = new TokenizerBuilder();
	b.setDictionary("embedded://ipadic");
	b.setMode("normal");
	return b.build();
}
export function withDictionary<T>(run: (dictionary: Dictionary) => T): T {
	let tokenizer: Tokenizer | undefined;
	try {
		return run({
			get tokenizer() {
				tokenizer ??= build();
				return tokenizer;
			},
			entries: new Map(),
		});
	} finally {
		tokenizer?.free();
	}
}
function tokenize({ tokenizer, entries }: Dictionary, text: string) {
	const bytes = Buffer.from(text);
	const list = tokenizer.tokenize(text);
	let cursor = 0,
		offset = 0;
	try {
		const words = list.map((token) => {
			const { byte_start, byte_end, surface, is_unknown: unknown } = token;
			const gap = bytes.toString("utf8", cursor, byte_start);
			assert(
				byte_start >= cursor &&
					byte_end > byte_start &&
					byte_end <= bytes.length &&
					!gap.trim(),
			);
			const start = offset + gap.length,
				end = start + surface.length;
			assert(
				text.slice(start, end) === surface &&
					Buffer.byteLength(surface) === byte_end - byte_start,
			);
			cursor = byte_end;
			offset = end;
			const id = token.word_id;
			let fields = unknown ? undefined : entries.get(id);
			if (!fields) {
				fields = details(token, unknown);
				if (!unknown) entries.set(id, fields);
			}
			return { start, end, surface, unknown, ...fields };
		});
		assert(!text.slice(offset).trim());
		return words;
	} finally {
		for (const token of list) token.free();
	}
}
export type Word = ReturnType<typeof tokenize>[number];

export function analyze(dictionary: Dictionary, text: string): Word[] {
	if (text === "") return [];
	const raw = tokenize(dictionary, text);
	const boundaries = new Uint8Array(text.length + 1);
	for (const part of clusters.segment(text)) boundaries[part.index] = 1;
	boundaries[text.length] = 1;
	const words: Word[] = [];
	for (let i = 0; i < raw.length; i++) {
		const word = raw[i];
		if (!word) continue;
		if (boundaries[word.start] && boundaries[word.end]) {
			words.push(word);
			continue;
		}
		let { start, end } = word;
		while (start > 0 && !boundaries[start]) start--;
		while (!boundaries[end]) {
			const next = raw[i + 1];
			if (next && next.start <= end) {
				end = next.end;
				i++;
			} else end++;
		}
		words.push({
			start,
			end,
			surface: text.slice(start, end),
			unknown: true,
			lemma: null,
			reading: null,
			part: null,
			subtype: null,
			subtype2: null,
			subtype3: null,
			form: null,
			conjugation: null,
		});
	}
	return words;
}
