import { analyze, type Word, withDictionary } from "./morphology.mts";
import { classify, type Name } from "./name-parts.mts";

function compact(a: Name, b: Word) {
	if (a.end === b.start || !classify(b)) return false;
	const [x, y, ...rest] = withDictionary((t) => analyze(t, a.term + b.surface));
	return (
		!!x &&
		!!y &&
		!rest.length &&
		x.surface === a.term &&
		y.surface === b.surface &&
		classify(x)?.role === "family" &&
		classify(y)?.role === "given"
	);
}
function joined(a: Name, b: Word): Name | null {
	if (b.unknown) return null;
	const place =
		a.kind === "place" &&
		b.part === "名詞" &&
		b.subtype === "接尾" &&
		b.subtype2 === "地域";
	const person =
		a.role === "family" && (classify(b)?.role === "given" || compact(a, b));
	if (!person && !place) return null;
	return {
		...a,
		term: a.term + b.surface,
		end: b.end,
		role: person ? "full" : "area",
		parts: [...a.parts, b],
	};
}
export function* names(text: string, words: Word[], combine: boolean) {
	let pending: Name | null = null;
	for (const w of words) {
		if (pending) {
			if (/^[\t\p{Zs}]+$/u.test(w.surface)) continue;
			const pair =
				w.end - pending.start <= 120 &&
				/^[\t\p{Zs}]*$/u.test(text.slice(pending.end, w.start))
					? joined(pending, w)
					: null;
			if (pair) {
				yield pair;
				pending = null;
				continue;
			}
			yield pending;
			pending = null;
		}
		const n = classify(w);
		if (!n) continue;
		if (combine && (n.role === "family" || n.kind === "place")) pending = n;
		else yield n;
	}
	if (pending) yield pending;
}
