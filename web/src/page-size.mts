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

type PageStyle = Pick<CSSStyleDeclaration, "getPropertyValue">;

export function sizeStack(
	stack: PageStyle & Pick<CSSStyleDeclaration, "setProperty">,
	nearby: readonly { surface: { style: PageStyle } }[],
	defaultRatio: string,
): void {
	if (!nearby.length) return;
	const widest = String(
		Math.max(
			...nearby.map(({ surface }) =>
				Number(surface.style.getPropertyValue("--page-ratio") || defaultRatio),
			),
		),
	);
	if (stack.getPropertyValue("--widest-ratio") !== widest)
		stack.setProperty("--widest-ratio", widest);
}
