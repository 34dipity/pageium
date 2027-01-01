const dots = /^[ー\p{Pe}]?[.．…‥・·⋯･]{3,}/u;
const numbers =
	/[\t\p{Zs}]*(?:[0-9０-９]{1,4}|[〇一二三四五六七八九]{1,4})(?:[\t\p{Zs}]*[,，、〜～–-][\t\p{Zs}]*(?:[0-9０-９]{1,4}|[〇一二三四五六七八九]{1,4}))*[\t\p{Zs}]*$/muy;

export function dottedLeader(text: string, start: number, end: number) {
	const matched = dots.exec(text.slice(start, end));
	if (!matched) return false;
	numbers.lastIndex = start + matched[0].length;
	if (!numbers.test(text)) return false;
	let line = start;
	while (line > 0 && !/[\n\r\u2028\u2029]/u.test(text.charAt(line - 1))) line--;
	return /\p{L}/u.test(text.slice(line, start));
}
