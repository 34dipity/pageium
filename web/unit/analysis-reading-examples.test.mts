import assert from "node:assert/strict";
import { test } from "node:test";

test("offers a read-only command for reading examples", async () => {
	const { definitions } = await import("../src/analysis/dispatch.mts");
	const example = definitions.find((d) => d.name === "reading_examples");
	assert(example?.annotations.readOnlyHint);
});
