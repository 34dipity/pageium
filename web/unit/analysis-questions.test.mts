import assert from "node:assert/strict";
import { test } from "node:test";

test("opens one model on demand and computes a fresh vector for each question", async () => {
	const api = await import("../src/analysis/questions.mts").catch(() => null);
	assert(api);
	const opened: string[] = [];
	let revision = 1;
	const open = async (directory: string) => {
		opened.push(directory);
		const value = revision;
		if (!value) throw new Error("damaged");
		return async (query: string) => Float32Array.of(value, query.length);
	};
	const ask = api.questions(open);
	assert.equal(opened.length, 0);
	const [a, b] = await Promise.all([ask("a", "海"), ask("a", "春の海")]);
	assert.deepEqual(a, Float32Array.of(1, 1));
	assert.deepEqual(b, Float32Array.of(1, 3));
	a.fill(0);
	revision++;
	assert.deepEqual(await ask("a", "海"), Float32Array.of(1, 1));
	assert.deepEqual(opened, ["a"]);
	assert.deepEqual(await api.questions(open)("a", "海"), Float32Array.of(2, 1));
	assert.deepEqual(await ask("b", "海"), Float32Array.of(2, 1));
	revision = 0;
	await assert.rejects(ask("a", "海"), /damaged/);
	assert.deepEqual(opened, ["a", "a", "b", "a"]);
	revision = 3;
	assert.deepEqual(await api.questions(open)("a", "海"), Float32Array.of(3, 1));
});

test("keeps the question encoder inside one shared reading", async () => {
	const { sharedReadings } = await import(
		"../src/analysis/shared-readings.mts"
	);
	const library = {
		base: "https://host/",
		books: async () => [],
		text: async () => null,
	};
	const first = sharedReadings(library);
	const second = sharedReadings(library);
	assert.equal(typeof first.question, "function");
	assert.notEqual(first.question, second.question);
	assert.notEqual(first.question, sharedReadings(first).question);
});
