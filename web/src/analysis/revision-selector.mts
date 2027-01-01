import { isRecord } from "../prepared-text.mts";
import { book, type Field } from "./fields.mts";
import { letter } from "./mark-fields.mts";
import { clusters } from "./pages.mts";
import { short } from "./revision-context.mts";
import type { groupKey } from "./revision-groups.mts";

type Key = ReturnType<typeof groupKey>;
function side(value: unknown) {
	if (typeof value !== "string" || !value || value.length > 16) return false;
	const letters = Array.from(clusters.segment(value));
	return letters.length <= 4 && letters.every((x) => letter.accepts(x.segment));
}
const text = (value: unknown): value is string =>
	typeof value === "string" && value.length <= 8 && short(value);
const letters = { type: "string", minLength: 1, maxLength: 8 };
const change = { type: "string", maxLength: 4 };
export const reading: Field<string> = { schema: change, accepts: text };
export const selector: Field<Key> = {
	schema: {
		type: "object",
		description:
			"Pass a group from the groups view to read its matches. Keep the width and evidence settings.",
		properties: {
			left: letters,
			right: letters,
			input: change,
			output: change,
			book: book.schema,
		},
		required: ["left", "right", "input", "output"],
		additionalProperties: false,
	},
	accepts: (v): v is Key =>
		isRecord(v) &&
		Object.keys(v).length === (Object.hasOwn(v, "book") ? 5 : 4) &&
		["left", "right", "input", "output"].every((k) => Object.hasOwn(v, k)) &&
		side(v.left) &&
		side(v.right) &&
		text(v.input) &&
		text(v.output) &&
		v.input !== v.output &&
		(!Object.hasOwn(v, "book") || book.accepts(v.book)),
};
export function sameGroup(a: Key, b: Key) {
	return (
		a.left === b.left &&
		a.right === b.right &&
		a.input === b.input &&
		a.output === b.output &&
		a.book === b.book
	);
}

export function fitsWidth({ left, right }: Key, width: number) {
	return [left, right].every(
		(s) => Array.from(clusters.segment(s)).length === width,
	);
}
