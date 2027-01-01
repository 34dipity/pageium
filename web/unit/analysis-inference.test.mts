import assert from "node:assert/strict";
import { test } from "node:test";

test("reads only matching page embeddings and skips inference without eligible text", async (t) => {
	const api = await import("../src/analysis/inference.mts").catch(() => null);
	assert(api);
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const root = mkdtempSync(join(tmpdir(), "pageium-vectors-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const index = join(root, "index");
	const db = new EmbeddedPages(index, false);
	const v = new Float32Array(384);
	v[2] = 1;
	db.add(pageKey("海"), v);
	db.close();
	const p = { book: "b", page: 1, url: "u", text: "川" };
	let calls = 0;
	const run = (text: string) =>
		api.infer(
			[{ ...p, text }],
			"海",
			0,
			1,
			{ index, model: "model" },
			async () => {
				calls++;
				return v;
			},
		);
	const stale = await run("川");
	assert.deepEqual([calls, stale.total, stale.analysis.unindexed], [0, 0, 1]);
	const current = await run("海");
	assert.deepEqual([calls, current.total, current.analysis.indexed], [1, 1, 1]);
	await assert.rejects(api.infer([p], "海", 0, 1, {}), /settings/);
});

test("reports malformed stored values separately from missing embeddings", async (t) => {
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const { infer } = await import("../src/analysis/inference.mts");
	const { DatabaseSync } = await import("node:sqlite");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const root = mkdtempSync(join(tmpdir(), "pageium-invalid-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const index = join(root, "index");
	const db = new EmbeddedPages(index, false);
	db.add(pageKey("空"), new Float32Array(384));
	db.close();
	const raw = new DatabaseSync(index);
	raw.exec("UPDATE embedded_pages SET vectors='unreadable'");
	raw.close();
	await assert.rejects(
		infer([{ text: "空", page: 1, book: "b", url: "u" }], "雲", 0, 1, {
			index,
			model: "m",
		}),
		/local index/,
	);
});

test("counts matching windows before inference and skips the model when none match", async (t) => {
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const { infer } = await import("../src/analysis/inference.mts");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const root = mkdtempSync(join(tmpdir(), "pageium-phrase-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const index = join(root, "index");
	const db = new EmbeddedPages(index, false);
	const v = new Float32Array(768);
	v[1] = v[385] = 1;
	const a = `${"海".repeat(355)}Ａ\n島${"山".repeat(80)}`;
	db.add(pageKey(a), v);
	db.add(pageKey("海岸"), v.slice(0, 384));
	db.close();
	const pages = [a, "海岸", "Ａ島港", ""].map((text, page) => ({
		text,
		book: "b",
		url: "u",
		page: page + 1,
	}));
	let calls = 0;
	const run = (contains?: string, ranking: "nearest" | "hybrid" = "nearest") =>
		infer(
			pages,
			"船",
			0,
			2,
			{ model: "model", index, ranking, contains },
			async (_, q) => {
				assert.equal(q, "船");
				calls++;
				const question = new Float32Array(384);
				question[0] = 1;
				return question;
			},
		);
	const missing = await run("島港");
	assert.deepEqual(missing.analysis.matching, { pages: 0, passages: 0 });
	assert.deepEqual([missing.total, calls], [0, 0]);
	const match = await run("a 島");
	assert.equal(match.total, 1);
	assert.deepEqual(match.analysis, {
		indexed: 2,
		blank: 1,
		unindexed: 1,
		passages: 3,
		matching: { pages: 1, passages: 2 },
		model: "multilingual-e5-small",
		ranking: "nearest",
		filtered: false,
		method: "similarity in matching passages",
	});
	assert.equal(match.hits[0]?.focus?.start, 355);
	const strict = await run("Ａ島", "hybrid");
	assert.equal(strict.total, 0);
	assert.deepEqual(strict.analysis.matching, match.analysis.matching);
	const all = await run();
	assert.equal(all.total, 2);
	assert(!("matching" in all.analysis));
	assert.equal(all.analysis.method, "unfiltered similarity");
	assert.equal(calls, 3);
});

test("matches independent passage rankings for overlaps and tied scores in both modes", async (t) => {
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const { infer } = await import("../src/analysis/inference.mts");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const root = mkdtempSync(join(tmpdir(), "pageium-overlap-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const index = join(root, "index");
	const db = new EmbeddedPages(index, false);
	const cases: [string, number[]][] = [
		[`${"海".repeat(355)}Ａ島${"浜".repeat(85)}`, [0.93, 0.93]],
		[`${"山".repeat(410)}a島`, [1, 0.96]],
		["A島口", [0.93]],
		["A島港", [0.4]],
		["海岸", [1]],
		["harbor a島", [0.88]],
	];
	const pages = cases.map(([text, scores], i) => {
		const v = new Float32Array(384 * scores.length);
		for (const [at, score] of scores.entries()) {
			v[at * 384] = score;
			v[at * 384 + 1] = Math.sqrt(1 - score * score);
		}
		db.add(pageKey(text), v);
		return { text, book: "b", url: "u", page: i + 1 };
	});
	db.close();

	const matching = cases.flatMap(([text, scores], i) =>
		scores.flatMap((value, slot) => {
			const start = slot * 336;
			const window = text
				.slice(start, start + 400)
				.normalize("NFKC")
				.toLowerCase();
			return window.includes("a島")
				? [{ page: i + 1, start, value, word: window.includes("harbor") }]
				: [];
		}),
	);
	assert.deepEqual(
		matching.filter((x) => x.page === 1).map((x) => x.start),
		[0, 336],
	);
	for (const ranking of ["nearest", "hybrid"] as const) {
		const nearest = ranking === "nearest";
		const best = matching
			.filter((x) => nearest || x.value >= (x.word ? 0.85 : 0.865))
			.map((x) => ({ ...x, score: x.value + (!nearest && x.word ? 0.32 : 0) }))
			.sort((x, y) => y.score - x.score || x.page - y.page || x.start - y.start)
			.filter((x, i, all) => all.findIndex((y) => y.page === x.page) === i);
		const result = await infer(
			pages,
			"harbor",
			0,
			10,
			{ index, model: "test", ranking, contains: "A島" },
			async () => {
				const vector = new Float32Array(384);
				vector[0] = 1;
				return vector;
			},
		);
		assert.deepEqual(result.analysis.matching, {
			pages: 5,
			passages: matching.length,
		});
		assert.deepEqual(
			result.hits.map((h) => [h.context.page, h.context.start]),
			best.map((x) => [x.page, x.start]),
		);
		const tied = result.hits.filter((h) => [1, 3].includes(h.context.page));
		assert.equal(tied[0]?.score, tied[1]?.score);
		assert.deepEqual(
			tied.map((h) => [h.context.page, h.context.start, h.focus?.start]),
			[
				[1, 0, 355],
				[3, 0, 0],
			],
		);
	}
});
