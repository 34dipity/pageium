import { analyze, type Word, withDictionary } from "./morphology.mts";
import { classify, type Name } from "./name-parts.mts";

type Probe = (text: string) => Word[];
function compact(a: Name, b: Word, probe: Probe) {
	if (a.end === b.start || !classify(b)) return false;
	const [x, y, ...rest] = probe(a.term + b.surface);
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
function joined(a: Name, b: Word, probe: Probe): Name | null {
	if (b.unknown) return null;
	const place =
		a.kind === "place" &&
		b.part === "名詞" &&
		b.subtype === "接尾" &&
		b.subtype2 === "地域";
	const person =
		a.role === "family" &&
		(classify(b)?.role === "given" || compact(a, b, probe));
	if (!person && !place) return null;
	return {
		...a,
		term: a.term + b.surface,
		end: b.end,
		role: person ? "full" : "area",
		parts: [...a.parts, b],
	};
}
export function* names(
	text: string,
	words: Word[],
	combine: boolean,
	probe: Probe = (s) => withDictionary((t) => analyze(t, s)),
) {
	let pending: Name | null = null;
	for (const w of words) {
		if (pending) {
			if (/^[\t\p{Zs}]+$/u.test(w.surface)) continue;
			const pair =
				w.end - pending.start <= 120 &&
				/^[\t\p{Zs}]*$/u.test(text.slice(pending.end, w.start))
					? joined(pending, w, probe)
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
