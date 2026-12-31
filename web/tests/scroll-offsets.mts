export async function scrollOffsets(
	area: Pick<Element, "scrollTop">,
	frame: typeof requestAnimationFrame = requestAnimationFrame,
) {
	const samples = [Math.round(area.scrollTop)];
	for (let i = 0; i < 2; i++) {
		await new Promise(frame);
		samples.push(Math.round(area.scrollTop));
	}
	return samples;
}
