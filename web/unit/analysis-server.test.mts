import assert from "node:assert/strict";
import { test } from "node:test";

test("replies to pings during work and suppresses cancelled tool responses", async () => {
	const api = await import("../src/analysis/server.mts").catch(() => null);
	assert(api);
	const lines: object[] = [];
	let received = () => {};
	const complete = new Promise<void>((resolve) => {
		received = resolve;
	});
	const send = async (reply: object) => {
		lines.push(reply);
		if (lines.length === 2) received();
	};
	const request = (
		id: number | undefined,
		method: string,
		params: object = {},
	) =>
		Buffer.from(
			`${JSON.stringify({
				jsonrpc: "2.0",
				id,
				method,
				params: {
					_meta: {
						"io.modelcontextprotocol/protocolVersion": "2026-07-28",
						"io.modelcontextprotocol/clientCapabilities": {},
					},
					...params,
				},
			})}\n`,
		);
	async function* input() {
		yield request(1, "tools/call", { name: "read_page" });
		yield request(2, "ping");
		yield request(undefined, "notifications/cancelled", { requestId: 1 });
		yield request(3, "tools/call", { name: "quality" });
		await complete;
	}
	let cancelled = false;
	await api.serve(input(), send, async (name, _args, signal) => {
		if (name === "read_page") {
			await new Promise<void>((resolve) =>
				signal.addEventListener("abort", () => resolve(), { once: true }),
			);
			cancelled = true;
		}
		return { ok: true, text: "{}" };
	});
	assert(cancelled);
	const data = JSON.parse(JSON.stringify(lines));
	assert.deepEqual(lines.length, 2);
	assert.equal(data[0].id, 2);
	assert.equal(data[1].id, 3);
	assert.equal(data[1].result.content[0].text, "{}");
});

test("preserves readable request IDs and handles malformed input by revision", async () => {
	const { serve } = await import("../src/analysis/server.mts");
	for (const protocolVersion of [undefined, "2025-11-25", "2025-06-18"]) {
		const lines: object[] = [];
		async function* input() {
			if (protocolVersion)
				yield Buffer.from(
					`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { clientInfo: {}, capabilities: {}, protocolVersion } })}\n`,
				);
			yield Buffer.from('x\n{"jsonrpc":"2.0","id":0}\n');
		}
		await serve(
			input(),
			async (reply) => {
				lines.push(reply);
			},
			async () => ({ ok: true, text: "" }),
		);
		const error = lines.at(-2);
		assert(error);
		assert.equal(Object.hasOwn(error, "id"), protocolVersion === "2025-06-18");
		if ("id" in error) assert.equal(error.id, null);
		const invalid = lines.at(-1);
		assert(invalid && "id" in invalid);
		assert.equal(invalid.id, 0);
	}
});

test("cancels running and queued tools on disconnect and on input errors", async () => {
	const { serve } = await import("../src/analysis/server.mts");
	for (const broken of [false, true]) {
		let runs = 0;
		let cancels = 0;
		const sent: object[] = [];
		async function* input() {
			for (const id of [1, 2])
				yield Buffer.from(
					`${JSON.stringify({ jsonrpc: "2.0", method: "tools/call", id, params: { name: "quality", _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} } } })}\n`,
				);
			if (broken) throw new Error("Input closed");
		}
		const done = serve(
			input(),
			async (msg) => {
				sent.push(msg);
			},
			async (_name, _args, signal) => {
				runs++;
				await new Promise<void>((resolve) => {
					const timer = setTimeout(resolve, 100);
					signal.addEventListener(
						"abort",
						() => {
							clearTimeout(timer);
							cancels++;
							resolve();
						},
						{ once: true },
					);
				});
				return { ok: true, text: "" };
			},
		);
		if (broken) await assert.rejects(done, /Input closed/);
		else await done;
		assert.deepEqual([runs, cancels, sent.length], [1, 1, 0]);
	}
});
