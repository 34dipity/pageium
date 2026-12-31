import { isRecord } from "../prepared-text.mts";
import type { Field } from "./fields.mts";
import type { Recognition } from "./reading-agreement.mts";

const engine = /^[a-z][a-z0-9-]{0,31}$/u;
const visible = /[^\s\u200b]/u;
const maxLength = 16384;

function recognition(value: unknown): value is Recognition {
	if (
		!isRecord(value) ||
		!Object.hasOwn(value, "engine") ||
		!Object.hasOwn(value, "text") ||
		Object.keys(value).length !== 2
	)
		return false;
	const { engine: name, text } = value;
	return (
		typeof name === "string" &&
		engine.test(name) &&
		typeof text === "string" &&
		text.length <= maxLength * 2 &&
		visible.test(text) &&
		!/\p{Cs}/u.test(text) &&
		Array.from(text).length <= maxLength
	);
}

export const singleReading: Field<Recognition> = {
	schema: {
		type: "object",
		required: ["engine", "text"],
		additionalProperties: false,
		properties: {
			engine: { type: "string", pattern: engine.source },
			text: {
				type: "string",
				minLength: 1,
				maxLength,
				pattern: visible.source,
			},
		},
	},
	accepts: recognition,
};

export const readings: Field<Recognition[]> = {
	schema: {
		type: "array",
		minItems: 2,
		maxItems: 4,
		uniqueItems: true,
		description:
			"Use a distinct label for each independent engine on the same page.",
		items: singleReading.schema,
	},
	accepts: (v): v is Recognition[] => {
		if (!Array.isArray(v) || v.length < 2 || v.length > 4) return false;
		const names = new Set<string>();
		for (const item of v) {
			if (!recognition(item) || names.has(item.engine)) return false;
			names.add(item.engine);
		}
		return true;
	},
};
