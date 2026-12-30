import assert from "node:assert/strict";
import { test } from "node:test";

test("bounds input before decoding and recovers framing after invalid UTF-8", async () => {
	const api = await import("../src/analysis/input.mts").catch(() => null);
	assert(api);
	async function* chunks() {
		const bytes = Buffer.from('{"s":"森"}\r\n');
		yield bytes.subarray(0, 7);
		yield bytes.subarray(7);
		yield Buffer.alloc(66000, 65);
		yield Buffer.from([66, 10, 255, 10]);
		yield Buffer.from("{}\n[]");
	}
	const values = [];
	for await (const frame of api.frames(chunks())) values.push(frame);
	assert.deepEqual(values, ['{"s":"森"}', null, null, "{}", "[]"]);
	async function* document() {
		yield Buffer.from("{\n");
		yield Buffer.from('"ok":true\n}');
	}
	assert.deepEqual(await api.argumentsFrom(document()), { ok: true });
	await assert.rejects(api.argumentsFrom(chunks()));
});
