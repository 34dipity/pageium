import assert from "node:assert/strict";
import { test } from "node:test";

test("counts each distinct reading toward a shared selection limit", async () => {
	const api = await import("../src/analysis/shared-readings.mts").catch(
		() => null,
	);
	assert(api);
	const signal = new AbortController().signal;
	let catalogs = 0,
		reads = 0;
	const page = "春".repeat(250000);
	const library = {
		base: "https://host/",
		books: async () => {
			catalogs++;
			return [];
		},
		text: async (id: string) => {
			reads++;
			if (id === "missing") return null;
			if (id === "many") return { pages: Array<string>(100000).fill("") };
			return {
				pages: Array<string>(id === "book" ? 127 : 1).fill(page),
				originals: { "1": page },
			};
		},
	};
	const source = api.sharedReadings(library);
	assert.equal(source.base, library.base);
	assert.equal(await source.books(signal), await source.books(signal));
	for (const id of ["missing", "book"])
		assert.equal(await source.text(id, signal), await source.text(id, signal));
	assert.deepEqual([catalogs, reads], [1, 2]);
	await assert.rejects(source.text("another", signal), /selection/);
	const fresh = api.sharedReadings(library);
	await fresh.text("many", signal);
	await assert.rejects(fresh.text("another", signal), /selection/);
	const empty = api.sharedReadings({ ...library, text: async () => null });
	for (let i = 0; i < 256; i++) await empty.text(String(i), signal);
	await assert.rejects(empty.text("256", signal), /selection/);
	await assert.rejects(empty.text("0", AbortSignal.abort()));
	await assert.rejects(source.books(AbortSignal.abort()));
});
