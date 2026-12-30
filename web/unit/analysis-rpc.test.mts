import assert from "node:assert/strict";
import { test } from "node:test";

test("rejects malformed envelopes and treats notifications as one way messages", async () => {
	const api = await import("../src/analysis/rpc.mts").catch(() => null);
	assert(api);
	const request = (obj: object) =>
		api.parse(JSON.stringify({ jsonrpc: "2.0", method: "ping", ...obj }));
	assert.equal(api.parse(null)?.error?.code, -32700);
	assert.equal(api.parse("[")?.error?.code, -32700);
	assert.equal(api.parse("[]")?.error?.code, -32600);
	for (const id of [null, 0.5, {}, false])
		assert.equal(request({ id })?.error?.code, -32600);
	assert.equal(request({ id: "a", params: [] })?.error?.code, -32602);
	assert.equal(request({ id: 2, result: [] })?.error?.code, -32600);
	assert.equal(request({ method: "notifications/initialized" })?.id, undefined);
	const item = request({ id: 0 });
	assert(item && !item.error);
	assert.deepEqual(item.params, {});
	assert.equal(item.method, "ping");
	assert.equal(item.id, 0);
});
