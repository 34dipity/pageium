import assert from "node:assert/strict";
import { test } from "node:test";

test("reports short gaps with support from a strict majority of engines", async () => {
	const api = await import("../src/analysis/reading-agreement.mts").catch(
		() => null,
	);
	assert(api);
	const refs = ["paper", "ink"].map((engine) => ({
		engine,
		text: "春夏秋冬ロabcd",
	}));
	const result = api.agreement("春夏秋冬口abcd", refs);
	assert.equal(result.required, 2);
	assert.deepEqual(result.gaps, [
		{
			start: 4,
			end: 5,
			support: [
				{ engine: "paper", start: 4, end: 5 },
				{ engine: "ink", start: 4, end: 5 },
			],
		},
	]);
	const tie = api.agreement("春夏秋冬口abcd", [
		...refs,
		{ engine: "note", text: "春夏秋冬字abcd" },
		{ engine: "type", text: "春夏秋冬字abcd" },
	]);
	assert.equal(tie.required, 3);
	assert.deepEqual(tie.gaps, []);
});
