import assert from "node:assert/strict";
import { test } from "node:test";

test("routes valid tools and distinguishes unknown methods and unsupported revisions", async () => {
	const api = await import("../src/analysis/route.mts").catch(() => null);
	assert(api);
	const { route } = api;
	const { Protocol } = await import("../src/analysis/protocol.mts");
	const p = new Protocol();
	function request(
		method: string,
		params: object = {},
		version = "2026-07-28",
	) {
		return route(p, {
			method,
			id: 1,
			params: {
				...params,
				_meta: {
					"io.modelcontextprotocol/protocolVersion": version,
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		});
	}
	const list = request("tools/list");
	assert(list && "result" in list);
	const view = JSON.parse(JSON.stringify(list.result));
	assert.equal(view.cacheScope, "private");
	assert.equal(view.resultType, "complete");
	assert(view.tools.some((t: { name: string }) => t.name === "read_page"));
	const call = request("tools/call", { name: "quality" });
	assert.deepEqual(call, { id: 1, name: "quality", args: {} });
	for (const [response, code] of [
		[request("tools/remove"), -32601],
		[request("tools/call", { name: "erase" }), -32602],
		[request("tools/list", {}, "2099-01-01"), -32022],
	] as const) {
		assert(response && "error" in response);
		assert.equal(response.error.code, code);
	}
});
