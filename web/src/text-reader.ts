import { type Book, openTranscript, positionLabel } from "./api";
import { element } from "./dom";
import {
	backToShelf,
	type ShelfLocation,
	shelfHref,
	type Visit,
} from "./location";
import { pageReading } from "./transcript";
import "./book-navigation.css";

export async function showText(
	root: HTMLElement,
	book: Book,
	shelf: ShelfLocation,
	signal: AbortSignal,
	visit?: Visit,
) {
	const reading = await openTranscript(book.id, signal, visit?.page);
	if (signal.aborted) return;
	const main = element("main", "text-reader");
	const title = element("h1", undefined, book.title);
	const controls = element("nav");
	controls.setAttribute("aria-label", "Pages");
	const prev = element("button", undefined, "Previous");
	const next = element("button", undefined, "Next");
	const position = element("h2");
	position.tabIndex = -1;
	controls.append(prev, next);
	const content = element("div");
	main.append(backToShelf(shelf), title, controls, position, content);
	const { total } = reading;
	function show(page: number, find = "") {
		const line = reading.page(page, find);
		if (!line) throw new Error("Missing page");
		position.textContent = positionLabel({ page, total });
		prev.disabled = page === 1;
		next.disabled = page === total;
		prev.onclick = () => show(page - 1);
		next.onclick = () => show(page + 1);
		content.replaceChildren(pageReading(line));
		history.replaceState(null, "", shelfHref(shelf, book.id, { page, find }));
		position.focus({ preventScroll: true });
		window.scrollTo(0, 0);
		content.querySelector("mark")?.scrollIntoView({ block: "nearest" });
	}
	document.title = `${book.title} · Pageium`;
	root.replaceChildren(main);
	show(reading.first, visit?.find);
}
