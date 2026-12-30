import assert from "node:assert/strict";
import type { Word } from "./morphology.mts";
import type { parseTags, WordTags } from "./word-tags.mts";

const stride = 8;
export const maxSpanBytes = 65536 * stride;

export function packWords(tags: WordTags, words: Word[]) {
	assert(words.length <= 65536);
	const spans = Buffer.alloc(stride * words.length);
	for (const [i, w] of words.entries()) {
		const offset = i * stride;
		spans.writeUInt16LE(w.start, offset);
		spans.writeUInt16LE(w.end - 1, offset + 2);
		spans.writeUInt32LE(tags.add(w), offset + 4);
	}
	return spans;
}

export function unpackWords(
	tags: ReturnType<typeof parseTags>,
	text: string,
	bytes: Uint8Array,
) {
	assert(bytes.length <= maxSpanBytes && bytes.length % stride === 0);
	const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
	const words: Word[] = [];
	let cursor = 0;
	for (let offset = 0; offset < data.length; offset += stride) {
		const start = data.readUInt16LE(offset);
		const end = data.readUInt16LE(offset + 2) + 1;
		const tag = tags[data.readUInt32LE(offset + 4)];
		assert(
			tag &&
				cursor <= start &&
				start < end &&
				end <= text.length &&
				!text.slice(cursor, start).trim(),
		);
		const [
			unknown,
			part,
			subtype,
			subtype2,
			subtype3,
			conjugation,
			form,
			base,
			reading,
		] = tag;
		const surface = text.slice(start, end);
		words.push({
			start,
			end,
			surface,
			unknown,
			part,
			subtype,
			subtype2,
			subtype3,
			conjugation,
			form,
			lemma: base === true ? surface : base,
			reading,
		});
		cursor = end;
	}
	assert(!text.slice(cursor).trim());
	return words;
}
