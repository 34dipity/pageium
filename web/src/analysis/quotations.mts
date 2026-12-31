import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";

const partners = new Map([
	["「", "」"],
	["『", "』"],
	["｢", "｣"],
]);
type Boundary = "edge" | "gap" | "blank";
interface Position {
	page: Page;
	start: number;
}
interface Opening extends Position {
	expected: string;
}
interface Quotation {
	kind: "paired" | "mismatch" | "open" | "close";
	opening?: Opening;
	closing?: Position;
	depth: number;
	boundary?: Boundary;
}
function* remaining(
	pending: Opening[],
	boundary: Boundary,
): Generator<Quotation> {
	while (pending.length)
		yield {
			kind: "open",
			depth: pending.length,
			opening: pending.pop(),
			boundary,
		};
}
export function* quotations(pages: Page[]): Generator<Quotation> {
	const pending: Opening[] = [];
	let last: Page | undefined;
	let boundary: Boundary = "edge";
	for (const page of pages) {
		const blank = !/[^\s\p{Cf}]/u.test(page.text);
		const edge = last?.book !== page.book;
		if (edge || blank || page.page !== (last?.page ?? 0) + 1) {
			boundary = edge ? "edge" : blank ? "blank" : "gap";
			yield* remaining(pending, boundary);
		}
		last = page;
		if (blank) {
			boundary = "blank";
			continue;
		}
		for (const m of page.text.matchAll(/[「」『』｢｣]/gu)) {
			const expected = partners.get(m[0]);
			if (expected) {
				if (pending.length >= 8192) throw new AnalysisError("scope");
				pending.push({ page, start: m.index, expected });
				continue;
			}
			const opening = pending.pop();
			const closing = { page, start: m.index };
			if (!opening) yield { kind: "close", depth: 0, closing, boundary };
			else
				yield {
					kind: opening.expected === m[0] ? "paired" : "mismatch",
					opening,
					closing,
					depth: pending.length + 1,
				};
		}
	}
	yield* remaining(pending, "edge");
}
