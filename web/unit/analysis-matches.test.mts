import assert from "node:assert/strict";
import { test } from "node:test";

test("maps every spelling to its printed span including line breaks and compatibility characters", async () => {
	const api = await import("../src/analysis/matches.mts").catch(() => null);
	assert(api);
	const line = "炭坑の炭\n鉱　炭鉱。は\u3099𠮷・㍍";
	function spans(
		q: string,
		mode: "verbatim" | "normalized" | "variants" = "variants",
	) {
		if (!api) throw new Error();
		return Array.from(
			api.matches(line, api.phrase(q, mode)),
			({ start, end }) => line.slice(start, end),
		);
	}
	assert.deepEqual(spans("炭鉱"), ["炭坑", "炭\n鉱", "炭鉱"]);
	assert.deepEqual(spans("炭鉱", "normalized"), ["炭\n鉱", "炭鉱"]);
	assert.deepEqual(spans("炭鉱", "verbatim"), ["炭鉱"]);
	assert.deepEqual(spans("ば𠮷"), ["は\u3099𠮷"]);
	assert.deepEqual(spans("メートル"), ["㍍"]);
	assert.deepEqual(spans("は", "verbatim"), []);
	assert.throws(() => api.phrase("\t", "variants"));
});
