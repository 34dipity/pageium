import { similarity } from "./line-similarity.mts";
import { type ReadingLine, readingLines } from "./reading-lines.mts";

type Evidence = NonNullable<ReturnType<typeof similarity>>;
type Choice = { other: ReadingLine; match: Evidence; second: number };

function offer(
	choices: Map<ReadingLine, Choice>,
	line: ReadingLine,
	other: ReadingLine,
	match: Evidence,
) {
	const previous = choices.get(line);
	if (!previous || previous.match.score < match.score) {
		choices.set(line, { other, match, second: previous?.match.score ?? 0 });
	} else previous.second = Math.max(previous.second, match.score);
}

export function compareLines(text: string, alternate: string) {
	const page = readingLines(text),
		reading = readingLines(alternate);
	const a = new Set(page.map((r) => r.form)),
		b = new Set(reading.map((r) => r.form));
	const sharedLines = new Set(
		page
			.filter((r) => r.points.length >= 8 && b.has(r.form))
			.map((r) => r.form),
	).size;
	const left = page.filter((r) => !b.has(r.form) && r.points.length >= 5);
	const right = reading.filter((r) => !a.has(r.form) && r.points.length >= 5);
	const forward = new Map<ReadingLine, Choice>(),
		reverse = new Map<ReadingLine, Choice>();
	if (sharedLines >= 2) {
		for (const x of left)
			for (const y of right) {
				const result = similarity(x, y);
				if (!result) continue;
				offer(forward, x, y, result);
				offer(reverse, y, x, result);
			}
	}
	const matches = left.flatMap((x) => {
		const best = forward.get(x);
		if (!best || best.match.score < 60) return [];
		const back = reverse.get(best.other);
		if (back?.other !== x) return [];
		const runnerUp = Math.max(best.second, back.second);
		if (best.match.score - runnerUp < 10) return [];
		return [{ page: x, reading: best.other, ...best.match, runnerUp }];
	});
	return { sharedLines, matches };
}
