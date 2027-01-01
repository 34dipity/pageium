import { eras } from "./printed-dates.mts";
import { printedNumber } from "./printed-number.mts";

const digits =
	"(?:[0-9０-９〇零一二三四五六七八九]{1,2}|[一二三四五六七八九]?十[一二三四五六七八九]?)";
const label = new RegExp(
	`^(?:(${eras.join("|")})(元|${digits})(?:・(${digits}))?|(${digits}))$`,
	"u",
);

export function eraLabel(text: string) {
	const match = label.exec(text);
	if (!match) return null;
	const [, name, form = "", explicit, continuation] = match;
	const month = explicit ?? continuation;
	return {
		era: eras.find((era) => era === name) ?? null,
		year: form === "元" ? 1 : printedNumber(form),
		month: month === undefined ? null : printedNumber(month),
	};
}
