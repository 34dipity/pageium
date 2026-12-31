import type { Field } from "./fields.mts";
import { clusters } from "./pages.mts";

const japanese =
	/^[\p{sc=Hiragana}\p{sc=Katakana}\p{Unified_Ideograph}々〇ーｰ](?:\u3099|\u309a|\uff9e|\uff9f|\p{Variation_Selector})?$/u;
const symbols = /^[\p{P}\p{Nd}\p{Sm}]{1,4}$/u;
export const mark: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: 4,
		pattern: symbols.source,
	},
	accepts: (s): s is string =>
		typeof s === "string" && s.length <= 8 && symbols.test(s),
};
export const letter: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: 2,
		pattern: japanese.source,
	},
	accepts: (s): s is string =>
		typeof s === "string" &&
		s.length <= 4 &&
		japanese.test(s) &&
		clusters.segment(s).containing(0)?.segment === s,
};
export const japaneseLetter = (s: string) => japanese.test(s);
