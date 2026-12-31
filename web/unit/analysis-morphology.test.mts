import assert from "node:assert/strict";
import { test } from "node:test";

test("maps dictionary offsets to the printed form across scripts and whitespace", async () => {
	const api = await import("../src/analysis/morphology.mts").catch(() => null);
	assert(api);
	const text = "𠮷\t海を渡った\n船。XYZ";
	const result = api.withDictionary((t) => api.analyze(t, text));
	assert.equal(result[0]?.unknown, true);
	assert.equal(result[0]?.lemma, null);
	assert.equal(result[1]?.reading, "ウミ");
	const verb = result.find((w) => w.part === "動詞");
	assert(verb);
	assert.equal(verb.surface, "渡っ");
	assert.equal(verb.lemma, "渡る");
	assert.equal(verb.start, 5);
	assert.equal(verb.end, 7);
	assert.equal(verb.form, "連用タ接続");
	assert.equal(result.at(-1)?.reading, null);
	for (const w of result) assert.equal(text.slice(w.start, w.end), w.surface);
});

test("keeps voiced marks and joined symbols inside complete surface forms", async () => {
	const { withDictionary, analyze } = await import(
		"../src/analysis/morphology.mts"
	);
	const text = "海を は\u3099す 𠮷\u{E0100}👩\u200d💻 船";
	const words = withDictionary((t) => analyze(t, text));
	const parts = new Intl.Segmenter("ja", { granularity: "grapheme" }).segment(
		text,
	);
	for (const w of words) {
		assert.equal(parts.containing(w.start)?.index, w.start);
		assert.equal(parts.containing(w.end)?.index ?? text.length, w.end);
		assert.equal(w.surface, text.slice(w.start, w.end));
	}
	assert(
		words.some(
			(w) => w.surface.includes("👩\u200d💻") && w.unknown && !w.reading,
		),
	);
	assert.equal(words.at(-1)?.lemma, "船");
});

test("reuses a dictionary entry within one scan and discards it before the next", async (context) => {
	const { withDictionary, analyze } = await import(
		"../src/analysis/morphology.mts"
	);
	const { Token } = await import("lindera-wasm-ipadic-nodejs");
	const calls = context.mock.method(Token.prototype, "getDetail");
	withDictionary((t) => {
		const first = analyze(t, "島");
		const count = calls.mock.callCount();
		assert(count > 0);
		assert.deepEqual(analyze(t, "島"), first);
		assert.equal(calls.mock.callCount(), count);
		assert.equal(analyze(t, "海")[0]?.lemma, "海");
	});
	const done = calls.mock.callCount();
	withDictionary((t) => analyze(t, "島"));
	assert(calls.mock.callCount() > done);
});

test("keeps the full dictionary classification for reuse across word searches", async () => {
	const { withDictionary, analyze } = await import(
		"../src/analysis/morphology.mts"
	);
	const words = withDictionary((t) => analyze(t, "東京へ行く。𠮷"));
	assert.deepEqual(
		words.slice(0, 1).map((w) => [w.subtype, w.subtype2, w.subtype3]),
		[["固有名詞", "地域", "一般"]],
	);
	assert.equal(words.at(-1)?.unknown, true);
	assert.equal(words.at(-1)?.subtype2, null);
	assert.equal(words.at(-1)?.subtype3, null);
});

test("waits for the first uncached page to initialize and release one tokenizer", async (context) => {
	const { withDictionary, analyze } = await import(
		"../src/analysis/morphology.mts"
	);
	const { Tokenizer, TokenizerBuilder } = await import(
		"lindera-wasm-ipadic-nodejs"
	);
	const build = context.mock.method(TokenizerBuilder.prototype, "build"),
		free = context.mock.method(Tokenizer.prototype, "free");
	withDictionary((t) => assert.deepEqual(analyze(t, ""), []));
	assert.equal(build.mock.callCount(), 0);
	assert.throws(
		() =>
			withDictionary((t) => {
				analyze(t, "空");
				analyze(t, "海");
				throw new Error("stop");
			}),
		/stop/u,
	);
	assert.equal(build.mock.callCount(), 1);
	assert.equal(free.mock.callCount(), 1);
});
