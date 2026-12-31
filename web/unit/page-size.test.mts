import assert from "node:assert/strict";
import { test } from "node:test";

test("holds page dimensions for an undelivered scroll even after the idle timer fires", async () => {
	const api = await import("../src/page-size.mts").catch(() => null);
	assert(api);
	const writes: string[] = [];
	const slot = {
		surface: {
			style: {
				setProperty(key: string, value: string | null) {
					writes.push(`${key}=${value}`);
				},
			},
		},
	};
	const pending = new Map([[slot, "1.3"]]);
	let anchors = 0;
	const keep = (resize: () => void) => {
		anchors++;
		resize();
	};
	const settle = (timer: number, observed: number, top: number) =>
		api.applyPageSizes(pending, keep, { timer, observed, top });
	settle(0, 160, 170);
	settle(21, 170, 170);
	settle(0, 170, 162);
	assert.equal(anchors, 0);
	assert.equal(pending.size, 1);
	assert.deepEqual(writes, []);
	settle(0, 162, 162);
	settle(0, 162, 162);
	assert.equal(anchors, 1);
	assert.equal(pending.size, 0);
	assert.deepEqual(writes, ["--page-ratio=1.3"]);
	pending.set(slot, "0.75");
	api.applyPageSizes(pending, keep);
	assert.equal(anchors, 2);
	assert.equal(pending.size, 0);
	assert.deepEqual(writes, ["--page-ratio=1.3", "--page-ratio=0.75"]);
});
