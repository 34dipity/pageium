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

test("updates the zoomed scroll width when the original replaces a narrower preview", async () => {
	const api = await import("../src/page-size.mts");
	const style = (initial = "") => {
		let value = initial;
		return {
			getPropertyValue: () => value,
			setProperty(_key: string, ratio: string | null) {
				value = ratio ?? "";
			},
		};
	};
	const preview = String(960 / 757);
	const page = String(660 / 520);
	const stack = style(preview);
	const slot = { surface: { style: style(preview) } };
	const nearby = [slot, { surface: { style: style() } }];
	const width = () => Math.round(500 * Number(stack.getPropertyValue()));
	assert.equal(width(), 634);
	api.applyPageSizes(new Map([[slot, page]]), (resize) => resize());
	assert("sizeStack" in api && typeof api.sizeStack === "function");
	api.sizeStack(stack, nearby, "0.8");
	assert.equal(width(), 635);
	api.sizeStack(stack, nearby, "1.4");
	assert.equal(width(), 700);
	api.sizeStack(stack, nearby, "0.7");
	assert.equal(width(), 635);
});
