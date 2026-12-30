import { fold, readTerms } from "../page-text.mts";
import { query } from "./fields.mts";
import { clusters } from "./pages.mts";

export type Mode = "verbatim" | "normalized" | "variants";

export function phrase(input: string, mode: Mode) {
	const terms = readTerms(input);
	if (!terms || !query.accepts(input))
		throw new Error("Enter a phrase of up to 120 characters");
	const project = mode === "verbatim" ? (s: string) => s : fold;
	const plain = mode === "variants" ? terms.exact : project(input);
	const literal = plain.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
	const pattern =
		(mode === "variants" ? terms.spellings?.source : undefined) ?? literal;
	return { project, pattern: new RegExp(pattern, "gu") };
}
type Phrase = ReturnType<typeof phrase>;

export function* matches(text: string, { project, pattern }: Phrase) {
	const folded = project(text);
	const parts = clusters.segment(text)[Symbol.iterator]();
	let offset = 0;
	for (const match of folded.matchAll(pattern)) {
		const stop = match.index + match[0].length;
		let start = -1,
			end = -1;
		while (offset < stop) {
			const part = parts.next();
			if (part.done) return;
			const { segment, index } = part.value;
			const size = project(segment).length;
			if (!size) continue;
			if (offset === match.index) start = index;
			offset += size;
			end = index + segment.length;
		}
		if (start >= 0 && offset === stop) yield { start, end };
	}
}
