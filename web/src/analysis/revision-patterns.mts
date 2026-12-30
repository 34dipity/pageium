import type { Page } from "./corpus.mts";
import { AnalysisError } from "./problems.mts";
import { type Difference, differences, example } from "./revision-spans.mts";

interface Group {
	count: number;
	pages: number;
	last: Page;
	first: Difference;
}

export function revisionPatterns(
	pages: Page[],
	imported: string | undefined,
	skip: number,
	take: number,
) {
	const groups = new Map<string, Map<string, Group>>();
	let coarse = 0,
		long = 0,
		total = 0,
		occurrences = 0;
	for (const edit of differences(pages)) {
		if (edit.coarse) {
			coarse++;
			continue;
		}
		const { originalStart, originalEnd, start, end, page } = edit;
		const input = edit.original.slice(originalStart, originalEnd);
		const output = page.text.slice(start, end);
		if (
			input.length > 64 ||
			output.length > 64 ||
			Array.from(input).length > 32 ||
			Array.from(output).length > 32
		) {
			long++;
			continue;
		}
		if (imported !== undefined && input !== imported) continue;
		occurrences++;
		const variants = groups.get(input) ?? new Map<string, Group>();
		const group = variants.get(output);
		if (group) {
			group.count++;
			if (group.last !== page) group.pages++;
			group.last = page;
		} else {
			if (++total > 50000) throw new AnalysisError("scope");
			variants.set(output, { count: 1, pages: 1, last: page, first: edit });
			groups.set(input, variants);
		}
	}
	const rows = Array.from(groups.values()).flatMap((values) =>
		Array.from(values.values(), ({ count, pages, first }) => ({
			count,
			pages,
			first,
			alternatives: values.size,
		})),
	);
	rows.sort((a, b) => b.pages - a.pages || b.count - a.count);
	const items = rows
		.slice(skip, skip + take)
		.map(({ first, ...row }) => ({ ...row, sample: example(first) }));
	return {
		total,
		occurrences,
		coarse,
		long,
		items,
		next: skip + take < total ? skip + take : null,
	};
}
