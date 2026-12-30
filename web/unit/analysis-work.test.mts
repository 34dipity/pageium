import assert from "node:assert/strict";
import { test } from "node:test";

test("executes a fresh query after cancelling a pending library read", async () => {
	const api = await import("../src/analysis/work.mts").catch(() => null);
	assert(api);
	const { createServer } = await import("node:http");
	const { once } = await import("node:events");
	const { Library } = await import("../src/analysis/library.mts");
	const abort = new AbortController();
	let requests = 0;
	const server = createServer((_req, res) => {
		if (++requests === 1) {
			abort.abort();
			return;
		}
		res.setHeader("content-type", "application/json");
		res.end('{"status":"ready","books":[]}');
	});
	server.listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const addr = server.address();
		assert(addr && typeof addr === "object");
		const run = api.isolate(new Library(`http://127.0.0.1:${addr.port}`));
		const first = await run("list_books", {}, abort.signal);
		assert(!first.ok);
		assert(abort.signal.aborted);
		const next = await run("list_books", {}, AbortSignal.timeout(10000));
		assert(next.ok);
		assert.equal(JSON.parse(next.text).total, 0);
		assert.equal(requests, 2);
	} finally {
		server.close();
		server.closeAllConnections();
	}
});
