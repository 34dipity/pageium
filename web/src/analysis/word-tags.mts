import assert from "node:assert/strict";
import type { Word } from "./morphology.mts";

type Field = string | null;
type Tag = [
	unknown: boolean,
	part: Field,
	subtype: Field,
	subtype2: Field,
	subtype3: Field,
	conjugation: Field,
	form: Field,
	lemma: Field | true,
	reading: Field,
];
const limit = 200000;
export const maxTagBytes = 32 * 1024 * 1024;

function valid(row: unknown): row is Tag {
	return (
		Array.isArray(row) &&
		row.length === 9 &&
		typeof row[0] === "boolean" &&
		row.every(
			(x, i) =>
				i === 0 ||
				x === null ||
				(!row[0] &&
					((i === 7 && x === true) ||
						(typeof x === "string" && x.length > 0 && x.length <= 512))),
		)
	);
}
export function parseTags(bytes: Uint8Array): Tag[] {
	assert(bytes.length <= maxTagBytes);
	const rows: unknown = JSON.parse(
		new TextDecoder("utf8", { fatal: true }).decode(bytes),
	);
	assert(Array.isArray(rows) && rows.length <= limit && rows.every(valid));
	return rows;
}

export class WordTags {
	readonly #ids = new Map<string, number>();
	add(w: Word) {
		const row: Tag = [
			w.unknown,
			w.part,
			w.subtype,
			w.subtype2,
			w.subtype3,
			w.conjugation,
			w.form,
			w.lemma === w.surface ? true : w.lemma,
			w.reading,
		];
		const key = JSON.stringify(row);
		const found = this.#ids.get(key);
		if (found !== undefined) return found;
		assert(this.#ids.size < limit && valid(row));
		const id = this.#ids.size;
		this.#ids.set(key, id);
		return id;
	}
	bytes() {
		const out = Buffer.from(`[${Array.from(this.#ids.keys()).join(",")}]`);
		assert(out.length <= maxTagBytes);
		return out;
	}
}
