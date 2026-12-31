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

test("applies the latest dimensions of two sheets around one reading point in a delayed frame", async () => {
	const { applyPageSizes } = await import("../src/page-size.mts");
	const sheet = () => ({
		surface: {
			style: {
				ratio: "",
				setProperty(key: string, value: string | null) {
					if (key === "--page-ratio") this.ratio = value ?? "";
				},
			},
		},
	});
	const a = sheet(),
		b = sheet();
	const sizes = () => [a.surface.style.ratio, b.surface.style.ratio];
	const pending = new Map([[a, "1.5"]]);
	const scroll = { timer: 0, top: 42.5, observed: 42 };
	applyPageSizes(pending, () => assert.fail("scroll still pending"), scroll);
	pending.set(a, "1.6");
	pending.set(b, "0.8");
	let anchors = 0;
	applyPageSizes(
		pending,
		(resize) => {
			anchors++;
			assert.deepEqual(sizes(), ["", ""]);
			resize();
			assert.deepEqual(sizes(), ["1.6", "0.8"]);
		},
		{ ...scroll, observed: scroll.top },
	);
	assert.equal(anchors, 1);
	assert.equal(pending.size, 0);
});
