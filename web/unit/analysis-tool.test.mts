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

test("checks argument combinations before preparing a read", async () => {
	const { tool, InputError } = await import("../src/analysis/tool.mts");
	const { integer } = await import("../src/analysis/fields.mts");
	let reads = 0;
	const t = tool(
		"range",
		"Read pages.",
		{ from: integer(1, 10, 2), through: integer(1, 10) },
		async ({ from, through }) => {
			reads++;
			return through - from + 1;
		},
		({ from, through }) => {
			if (from > through) throw new InputError();
		},
	);
	assert.equal(typeof t.prepare, "function");
	for (const v of [{}, { through: 1 }, { through: 11 }, { through: 2, x: 1 }])
		assert.throws(() => t.prepare(v), InputError);
	const read = t.prepare({ through: 5 });
	const source = { base: "", books: async () => [], text: async () => null };
	await assert.rejects(read(source, AbortSignal.abort()));
	assert.equal(reads, 0);
	assert.equal(await read(source, new AbortController().signal), 4);
	assert.equal(reads, 1);
});
