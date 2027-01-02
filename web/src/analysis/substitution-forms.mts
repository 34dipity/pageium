import type { Page } from "./corpus.mts";
import type { Field } from "./fields.mts";
import { letter } from "./mark-fields.mts";
import { type Criteria, training } from "./revision-support.mts";

const shortInput =
	/^(?:[\p{L}\p{M}\p{Nd}\p{Sm}]{1,3}|\p{Nd}[.:：．]|\(\p{Nd}\)|（\p{Nd}）)$/u;
export const imported: Field<string> = {
	schema: {
		type: "string",
		minLength: 1,
		maxLength: 3,
		pattern: shortInput.source,
	},
	accepts: (s): s is string =>
		typeof s === "string" && s.length <= 6 && shortInput.test(s),
};
const digits = /^[〇零一二三四五六七八九]/u;
export const replacement: Field<string> = {
	schema: { ...letter.schema, not: { pattern: digits.source } },
	accepts: (s): s is string => letter.accepts(s) && !digits.test(s),
};

export function substitutionForms(
	pages: Page[],
	evidence: Criteria["evidence"],
) {
	return training(
		pages,
		{ width: 1, kind: "replacement", evidence },
		({ input, output }) => {
			if (imported.accepts(input) && replacement.accepts(output))
				return { left: "", right: "", input, output };
			return undefined;
		},
	);
}
