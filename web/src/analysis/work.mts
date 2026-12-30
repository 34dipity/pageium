import { parentPort, Worker, workerData } from "node:worker_threads";
import { isRecord } from "../prepared-text.mts";
import { execute, type ResponseText } from "./dispatch.mts";
import { Library } from "./library.mts";

export type Run = (
	name: string,
	args: unknown,
	signal: AbortSignal,
) => Promise<ResponseText>;
const stopped = {
	ok: false,
	text: "Analysis stopped. Retry with fewer books.",
};

export function isolate(library: Library): Run {
	return async (name, args, signal) => {
		if (signal.aborted) return stopped;
		const worker = new Worker(new URL(import.meta.url), {
			workerData: { name, args, base: library.base },
			resourceLimits: { maxOldGenerationSizeMb: 512 },
		});
		const deadline = AbortSignal.any([signal, AbortSignal.timeout(90000)]);
		let stop = () => {};
		const promise = new Promise<ResponseText>((resolve) => {
			stop = () => resolve(stopped);
			deadline.addEventListener("abort", stop, { once: true });
			worker
				.once("error", stop)
				.once("exit", stop)
				.once("message", (reply: unknown) => {
					if (
						isRecord(reply) &&
						typeof reply.ok === "boolean" &&
						typeof reply.text === "string"
					)
						resolve({ ok: reply.ok, text: reply.text });
					else stop();
				});
		});
		try {
			return await promise;
		} finally {
			deadline.removeEventListener("abort", stop);
			await worker.terminate();
		}
	};
}

const task: unknown = workerData;
if (
	parentPort &&
	isRecord(task) &&
	typeof task.name === "string" &&
	typeof task.base === "string"
) {
	const source = new Library(task.base);
	parentPort.postMessage(
		await execute(task.name, task.args, source, new AbortController().signal),
	);
}
