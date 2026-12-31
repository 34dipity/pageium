const tail =
	/[\p{Unified_Ideograph}々〇\p{sc=Katakana}ーｰ\u3099\u309a\uff9e\uff9f\p{Variation_Selector}]+$/u;
const notes =
	/\(([^()（）\r\n\u2028\u2029]{1,24})\)|（([^()（）\r\n\u2028\u2029]{1,24})）/gu;

export function termKey(raw: string) {
	if (
		raw.length > 48 ||
		Array.from(raw).length > 24 ||
		tail.exec(raw)?.index !== 0
	)
		return;
	const key = raw.normalize("NFKC");
	if (
		Array.from(key).length <= 24 &&
		/^(?:[\p{Unified_Ideograph}々〇\p{sc=Katakana}ー]\p{Variation_Selector}?)+$/u.test(
			key,
		) &&
		/[\p{Unified_Ideograph}〇\p{sc=Katakana}]/u.test(key)
	)
		return key;
	return;
}
const latinSymbols =
	/^[\p{sc=Latin}ℓΑ-ΡΣ-Ωα-ω0-9_.:%+\-＋０-９－：％．＿₀-₉・･·'’＇ \u3000]+$/u;
function latin(raw: string, key: string) {
	if (
		!latinSymbols.test(raw.normalize("NFC")) ||
		!latinSymbols.test(key) ||
		/\p{Nl}/u.test(raw) ||
		!/\p{sc=Latin}/u.test(key)
	)
		return false;
	if (key.includes(" ") && !/\p{sc=Latin}{2}/u.test(key)) return false;
	return key.split(/[ ・·'’]/u).every((part) => part.length > 0);
}
export function noteKind(raw: string) {
	if (Array.from(raw).length > 24) return;
	const key = raw.normalize("NFKC");
	if (Array.from(key).length > 24) return;
	if (latin(raw, key)) return "latin";
	if (
		/^[\p{sc=Hiragana}\p{sc=Katakana}ーｰ\u3099\u309a\uff9e\uff9f・･]+$/u.test(
			raw,
		) &&
		key
			.split("・")
			.every(
				(part) =>
					/^[\p{sc=Hiragana}\p{sc=Katakana}ー]+$/u.test(part) &&
					/[\p{sc=Hiragana}\p{sc=Katakana}]/u.test(part),
			)
	)
		return "kana";
	return;
}

export function* annotations(text: string, layout: "line" | "joined") {
	for (const m of text.matchAll(notes)) {
		const note = m[1] ?? m[2];
		if (!note) continue;
		const kind = noteKind(note);
		if (!kind) continue;
		const base = Math.max(0, m.index - 64);
		const before = text.slice(base, m.index).replace(/[ \t　]{1,8}$/u, "");
		const here = before.match(tail)?.[0] ?? "";
		let raw = here,
			termEnd = base + before.length,
			start = termEnd - here.length;
		if (layout === "joined") {
			const gap = before
				.slice(0, before.length - here.length)
				.match(/(?:\r\n|[\r\n\u2028\u2029])$/u)?.[0];
			if (!gap) continue;
			const prior = before
				.slice(0, before.length - here.length - gap.length)
				.match(tail)?.[0];
			if (!prior) continue;
			raw = prior + here;
			start -= prior.length + gap.length;
			if (!here) termEnd -= gap.length;
		}
		const term = termKey(raw);
		if (term)
			yield {
				term,
				annotation: note.normalize("NFKC"),
				kind,
				start,
				termEnd,
				noteStart: m.index + 1,
				end: m.index + m[0].length,
			};
	}
}
