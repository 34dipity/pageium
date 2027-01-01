import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { isMainThread } from "node:worker_threads";

export { embedQuestion } from "../../src/embedding.mts";

const embedding = new URL("../../src/embedding.mts", import.meta.url);
if (!isMainThread)
	registerHooks({
		resolve(specifier, context, next) {
			const result = next(specifier, context);
			return result.url === embedding.href
				? { url: import.meta.url, shortCircuit: true }
				: result;
		},
	});

export function fixedQuestion() {
	const vector = new Float32Array(384);
	vector[0] = 1;
	return vector;
}
let opened = false;
export async function loadModel(directory: string, threads: number) {
	assert(!opened);
	opened = true;
	assert.equal(threads, 2);
	assert.equal(directory, "fixture");
	return async (query: string) => {
		assert.match(query, /^query: (海|辺)$/u);
		return fixedQuestion();
	};
}
