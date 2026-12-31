import { InputError } from "./tool.mts";
export interface Target {
	query: string;
	field: "lemma" | "surface" | "reading";
	part?: string;
	subtype?: string;
}
export function wordKey(s: string, field: Target["field"]) {
	const n = s.normalize("NFKC").toLowerCase();
	return field === "reading"
		? n.replace(/[ぁ-ゖ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
		: n;
}
export function singleWord(query: string, field: Target["field"]) {
	const q = wordKey(query.trim(), field);
	if (!q || /\s/u.test(q)) throw new InputError();
	return q;
}
export function passageKeys(
	queries: string[],
	field: Target["field"],
	limit: number,
) {
	const keys = queries.map((q) => singleWord(q, field));
	if (new Set(keys).size !== keys.length || limit < keys.length)
		throw new InputError();
	return keys;
}
