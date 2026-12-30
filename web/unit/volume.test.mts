import assert from "node:assert/strict";
import { test } from "node:test";
import * as catalog from "../src/api.ts";

test("loads volume parts on demand and releases them when the book closes", async () => {
	assert.equal(typeof catalog.Volume, "function");
	const requests: number[] = [];
	const closed: number[] = [];
	const volume = new catalog.Volume(
		[
			{ part: 1, page: 9, citation: 1 },
			{ part: 2, page: 4, citation: 2 },
			{ part: 1, page: 10, citation: 3 },
		],
		(part: number) => {
			requests.push(part);
			return {
				promise: Promise.resolve({
					getPage: async (page: number) => [part, page],
				}),
				destroy: async () => {
					closed.push(part);
				},
			};
		},
	);
	assert.equal(volume.numPages, 3);
	await assert.rejects(volume.getPage(4));
	assert.deepEqual(requests, []);
	assert.deepEqual(await Promise.all([volume.getPage(1), volume.getPage(3)]), [
		[1, 9],
		[1, 10],
	]);
	assert.deepEqual(requests, [1]);
	assert.deepEqual(await volume.getPage(2), [2, 4]);
	await volume.destroy();
	await volume.destroy();
	await assert.rejects(volume.getPage(1));
	assert.deepEqual(requests, [1, 2]);
	assert.deepEqual(closed, [1, 2]);
});
