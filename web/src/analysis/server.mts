import { frames } from "./input.mts";
import { Protocol } from "./protocol.mts";
import { route } from "./route.mts";
import { failure, type Id, parse, result } from "./rpc.mts";
import type { Run } from "./work.mts";

export async function serve(
	input: AsyncIterable<Uint8Array>,
	send: (response: object) => Promise<void>,
	run: Run,
) {
	const protocol = new Protocol();
	const pending = new Map<Id, AbortController>();
	let queue = Promise.resolve();
	async function* requests() {
		try {
			yield* frames(input);
		} finally {
			for (const control of pending.values()) control.abort();
			await queue;
		}
	}
	for await (const line of requests()) {
		const message = parse(line, protocol.unknownId);
		if (!message) continue;
		if (message.error) {
			await send(message);
			continue;
		}
		const { method, params, id } = message;
		if (id === undefined && method === "notifications/cancelled") {
			const key = params.requestId;
			if (typeof key === "string" || typeof key === "number")
				pending.get(key)?.abort();
			continue;
		}
		if (id !== undefined && pending.has(id)) {
			await send(failure(protocol.unknownId, -32600, "Duplicate request ID"));
			continue;
		}
		const response = route(protocol, message);
		if (!response) continue;
		if (!("name" in response)) {
			await send(response);
			continue;
		}
		const key = response.id;
		if (pending.size >= 8) {
			await send(failure(key, -32000, "Analysis queue full"));
			continue;
		}
		const control = new AbortController();
		pending.set(key, control);
		queue = queue.then(async () => {
			try {
				if (control.signal.aborted) return;
				const reply = await run(
					response.name,
					response.args,
					control.signal,
				).catch(() => ({ ok: false, text: "Analysis stopped." }));
				const content = [{ type: "text", text: reply.text }];
				if (!control.signal.aborted)
					await send(result(key, { content, isError: !reply.ok }));
			} finally {
				pending.delete(key);
			}
		});
	}
}
