import assert from "node:assert/strict";
import { test } from "node:test";

test("rejects unknown keys and applies declared defaults before tool execution", async () => {
	const api = await import("../src/analysis/tool.mts").catch(() => null);
	assert(api);
	const { query, integer, optional } = await import(
		"../src/analysis/fields.mts"
	);
	let count = 0;
	const example = api.tool(
		"example",
		"Read a phrase.",
		{ query, near: optional(query), take: integer(1, 5, 2) },
		async (args) => {
			count++;
			return args;
		},
	);
	const schema = example.info.inputSchema;
	assert.deepEqual(schema.required, ["query"]);
	assert.equal(schema.additionalProperties, false);
	assert.equal(example.info.annotations.readOnlyHint, true);
	const call = (args: unknown) =>
		example.run(
			args,
			{ base: "", books: async () => [], text: async () => null },
			new AbortController().signal,
		);
	for (const args of [
		null,
		[],
		{},
		{ query: "ok", take: null },
		{ query: "ok", url: "http://host" },
		JSON.parse('{"query":"ok","__proto__":1}'),
		{ query: "ok", take: 10 },
	])
		await assert.rejects(call(args), api.InputError);
	assert.equal(count, 0);
	assert.deepEqual(await call({ query: "ok" }), {
		query: "ok",
		near: undefined,
		take: 2,
	});
	assert.equal(count, 1);
});
