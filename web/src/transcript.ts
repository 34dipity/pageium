import type { transcript } from "./api";
import { element } from "./dom";

function paragraph(text: string) {
	const p = element("p", undefined, text);
	if (/[ぁ-ゖァ-ヺ]/u.test(text)) p.lang = "ja";
	p.dir = "auto";
	return p;
}

export function pageReading(line: NonNullable<ReturnType<typeof transcript>>) {
	const section = element("div", "page-reading");
	const p = paragraph(line.before + line.match + line.after);
	if (line.match)
		p.replaceChildren(
			line.before,
			element("mark", undefined, line.match),
			line.after,
		);
	if (!p.textContent?.trim()) p.textContent = "No text on this page";
	section.append(p);
	if (line.original !== undefined) {
		const source = element("details");
		source.append(
			element("summary", undefined, "Imported text"),
			paragraph(line.original || "No text on this page"),
		);
		section.append(source);
	}
	if (line.citation) {
		const link = element("a", undefined, "Page record");
		link.href = `./pages/${line.citation}`;
		section.append(link);
	}
	return section;
}
