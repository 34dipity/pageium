import type { Page } from "./corpus.mts";
import { type EditRange, editRanges } from "./edit-ranges.mts";
import { type Difference, example } from "./revision-spans.mts";

const mark = /[「」『』｢｣]/u;
const marks = /^[「」『』｢｣]+$/u;
function exchange(a: EditRange, b: EditRange, original: string, text: string) {
	const moved =
		original.slice(a.originalStart, a.originalEnd) ||
		text.slice(a.start, a.end);
	if (
		(a.start !== a.end && a.originalEnd !== a.originalStart) ||
		(b.start !== b.end && b.originalEnd !== b.originalStart)
	)
		return false;
	if (
		original.slice(a.originalStart, a.originalEnd) !==
			text.slice(b.start, b.end) ||
		text.slice(a.start, a.end) !==
			original.slice(b.originalStart, b.originalEnd)
	)
		return false;
	return (
		marks.test(moved) ||
		marks.test(original.slice(a.originalEnd, b.originalStart))
	);
}
function* changed(page: Page): Generator<Difference> {
	const { original, text } = page;
	if (
		original === undefined ||
		original === text ||
		(!mark.test(original) && !mark.test(text))
	)
		return;
	const edits = editRanges(original, text);
	let i = 0;
	while (i < edits.length) {
		const a = edits[i++];
		if (!a) break;
		const b = edits[i];
		if (b && exchange(a, b, original, text)) {
			yield { ...a, page, original, originalEnd: b.originalEnd, end: b.end };
			i++;
		} else if (
			mark.test(original.slice(a.originalStart, a.originalEnd)) ||
			mark.test(text.slice(a.start, a.end))
		)
			yield { ...a, page, original };
	}
}
export function quoteChanges(pages: Page[], skip: number, take: number) {
	const items = [];
	let total = 0,
		coarse = 0,
		found = 0;
	for (const page of pages) {
		let first = true;
		for (const edit of changed(page)) {
			if (first) found++;
			first = false;
			if (edit.coarse) coarse++;
			if (total++ >= skip && items.length < take) items.push(example(edit));
		}
	}
	return {
		total,
		coarse,
		pages: found,
		next: skip + take < total ? skip + take : null,
		items,
	};
}
