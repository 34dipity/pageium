import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

test("reads a bounded page with an optional original and stable citation", async () => {
	const api = await import("../src/analysis/pages.mts").catch(() => null);
	assert(api);
	const page = {
		book: "x",
		page: 2,
		url: "https://host/#page=2",
		record: "https://host/pages/9",
		text: "水は\u3099𠮷野家",
		original: "旧",
	};
	const current = api.readPage([page], 2, 0, 2, false);
	assert.equal(current.text, "水");
	assert.equal(current.next, 1);
	assert.equal(current.record, page.record);
	assert.equal(
		current.digest,
		createHash("sha256").update(page.text).digest("hex"),
	);
	assert(!("original" in current));
	assert.equal(api.readPage([page], 2, 1, 3, false).text, "は\u3099");
	assert.equal(api.readPage([page], 2, 3, 10, false).text, "𠮷野家");
	assert.equal(api.readPage([page], 2, 0, 4, true).text, "旧");
	assert.throws(() => api.readPage([page], 2, 2, 4, false));
	assert.throws(() => api.readPage([page], 3, 0, 4, false));
	assert.throws(() =>
		api.readPage([{ ...page, original: undefined }], 2, 0, 4, true),
	);
});
