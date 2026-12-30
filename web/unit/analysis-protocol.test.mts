import assert from "node:assert/strict";
import { test } from "node:test";

test("supports request discovery and legacy initialization without mixing client states", async () => {
	const api = await import("../src/analysis/protocol.mts").catch(() => null);
	assert(api);
	const session = new api.Protocol();
	const key = "io.modelcontextprotocol/protocolVersion";
	const capabilities = "io.modelcontextprotocol/clientCapabilities";
	const modern = { _meta: { [key]: "2026-07-28", [capabilities]: {} } };
	assert.throws(() => session.negotiate("tools/list", {}));
	assert.throws(() =>
		session.negotiate("tools/list", { _meta: { [key]: "2026-07-28" } }),
	);
	assert.throws(
		() =>
			session.negotiate("server/discover", {
				_meta: { ...modern._meta, [key]: "2099-01-01" },
			}),
		api.UnsupportedVersion,
	);
	const found = session.negotiate("server/discover", modern);
	assert(found && "supportedVersions" in found);
	assert(found.supportedVersions.includes("2026-07-28"));
	assert.equal(found.cacheScope, "private");
	assert.equal(session.negotiate("tools/list", modern), null);
	assert.throws(() => session.negotiate("tools/list", {}));
	const init = session.negotiate("initialize", {
		clientInfo: { name: "test", version: "1" },
		capabilities: {},
		protocolVersion: "2025-11-25",
	});
	assert(init && "protocolVersion" in init);
	assert.equal(init.protocolVersion, "2025-11-25");
	assert.throws(() => session.negotiate("tools/list", {}));
	session.initialized();
	assert.equal(session.negotiate("tools/list", {}), null);
});
