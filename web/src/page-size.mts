interface Paper {
	surface: { style: Pick<CSSStyleDeclaration, "setProperty"> };
}

export function applyPageSizes<T extends Paper>(
	sizes: Map<T, string>,
	keepPoint: (resize: () => void) => void,
	scroll?: { timer: number; observed: number; top: number },
) {
	if (
		!sizes.size ||
		(scroll && (scroll.timer || scroll.top !== scroll.observed))
	)
		return;
	keepPoint(() => {
		for (const [slot, ratio] of sizes)
			slot.surface.style.setProperty("--page-ratio", ratio);
		sizes.clear();
	});
}
