import assert from "node:assert/strict";
import { test } from "node:test";

test("keeps the middle frame when the reader leaves and returns to the target", async () => {
	const { scrollOffsets } = await import("../tests/scroll-offsets.mts");
	const area = { scrollTop: 472.1 };
	const next = [473, 471.9];
	const samples = await scrollOffsets(area, (render) => {
		area.scrollTop = next.shift() ?? 0;
		render(0);
		return 0;
	});
	assert.deepEqual(samples, [472, 473, 472]);
});
