import assert from "node:assert/strict";
import { test } from "node:test";

test("identifies hidden controls without marking ordinary line breaks or guessing a replacement", async () => {
	const api = await import("../src/analysis/quality.mts").catch(() => null);
	assert(api);
	const pages = [
		"例\n二\r\n三\t四",
		"先\0次\u0003",
		"本文。。",
		"",
		"末\u202e尾",
	].map((text, i) => ({ book: "a", url: "page", page: i + 1, text }));
	const report = api.quality(pages, undefined, 0, 2);
	assert.equal(report.total, 4);
	assert.equal(report.counts.control, 2);
	assert.equal(report.counts.direction, 1);
	assert.equal(report.counts.empty, 1);
	assert.equal(report.counts.doubled, 1);
	assert.equal(report.next, 2);
	const controls = api.quality(pages, "control", 0, 10);
	assert.equal(controls.total, 1);
	assert.equal(controls.items[0]?.page, 2);
	assert.equal(controls.items[0]?.start, 1);
	assert.equal(controls.items[0]?.match, "\0");
	assert(!("replacement" in (controls.items[0] ?? {})));
});

test("locates normalized recognition findings in the original page text", async () => {
	const { quality } = await import("../src/analysis/quality.mts");
	for (const [kind, text, match] of [
		["bracket", "𠮷「資料】", "】"],
		["doubled", "朝、\n 、昼", "、\n 、"],
		["unreadable", "□ 見出し\n東京の□はどこ", "□"],
		["lookalike", "あが\nア口マ", "口"],
		["number", "㍍ ２ Ｏ ３", "Ｏ"],
	] as const) {
		const { items } = quality(
			[{ book: "a", url: "page", page: 1, text }],
			kind,
			0,
			1,
		);
		assert.equal(items[0]?.match, match);
		assert.equal(items[0]?.start, text.lastIndexOf(match));
		assert.equal(items[0]?.end, text.lastIndexOf(match) + match.length);
	}
});

test("ignores partial method calls in quotations while preserving surrounding errors", async () => {
	const { quality } = await import("../src/analysis/quality.mts");
	const body = "「app.show（...」と「bar.click('x',fn() {」";
	const pages = [body, `${body}。「引用（途中」`, `${body}。「本】`].map(
		(text, page) => ({ text, page, book: "a", url: "p" }),
	);
	const found = quality(pages, "bracket", 0, 5);
	assert.equal(found.total, 2);
	assert.equal(found.items[0]?.match, "」");
	assert.equal(found.items[0]?.start, pages[1]?.text.lastIndexOf("」"));
	assert.equal(found.items[1]?.match, "】");
});

test("maps composed syllables and expanded marks back to whole source clusters", async () => {
	const { quality } = await import("../src/analysis/quality.mts");
	const { matches, phrase } = await import("../src/analysis/matches.mts");
	const text = "𠮷 \u3131\u314f㍍\n、、次";
	const page = { text, page: 1, book: "a", url: "p" };
	const expected = { start: text.indexOf("、"), end: text.indexOf("次") };
	const [first] = quality([page], "doubled", 0, 1).items;
	assert.equal(first?.match, "、、");
	assert.equal(first?.start, expected.start);
	const hit = (q: string) => Array.from(matches(text, phrase(q, "normalized")));
	assert.deepEqual(hit("、、"), [expected]);
	assert.deepEqual(hit("\uac00"), [{ start: 3, end: 5 }]);
	assert.deepEqual(hit("メートル"), [{ start: 5, end: 6 }]);
	assert.deepEqual(hit("メー"), []);
	assert.deepEqual(Array.from(matches(text, phrase("\u3131", "verbatim"))), [
		{ start: 3, end: 4 },
	]);
});

test("exposes both folded offsets for each mismatched pair in closing order", async () => {
	const mod = await import("../src/recognition.mts");
	const each = Reflect.get(mod, "bracketSpans");
	assert.equal(typeof each, "function");
	const text = "𠮷[「朝】夕)。「a.b(x」(1)2)「末』";
	const expected = [
		["「", "】", "」"],
		["[", ")", "]"],
		["「", "』", "」"],
	];
	const hits = [...each(text)];
	assert.deepEqual(
		hits.map((x) => [text[x.opening], text.slice(x.start, x.end), x.expected]),
		expected,
	);
	assert.deepEqual(
		hits.map((x) => x.opening),
		[3, 2, text.lastIndexOf("「")],
	);
	assert.equal(hits.length, mod.findings(text).bracket);
	assert.deepEqual(mod.firstFinding(text, "bracket"), { start: 5, end: 6 });
});

test("enumerates each normalized recognition hit without changing the summary", async () => {
	const api = await import("../src/recognition.mts");
	const each = Reflect.get(api, "findingSpans");
	assert.equal(typeof each, "function");
	const text =
		"□ 項目\n㍍２Ｏ３。 。 朝、、夕。ア口マとア口マ。「話】と（本』。３〇４。海辺の□小学校と〓";
	for (const [k, count] of Object.entries(api.findings(text))) {
		if (k === "empty") continue;
		const spans = [...each(text, k)];
		assert.equal(count, 2);
		assert.equal(spans.length, count);
		assert(spans[0] && spans[1]);
		assert(spans[0].start < spans[1].start);
		assert.deepEqual(api.firstFinding(text, k), {
			start: spans[0].start,
			end: spans[0].end,
		});
	}
	assert.deepEqual([...each(text, "other")], []);
});

test("separates joined warnings by their original positions before paging", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const id = "b".repeat(64);
	const pages = ["㍍ ２Ｏ\r\n３、２ Ｏ ３、２\nＯ３", "２Ｏ３", "７〇\n８"];
	let reads = 0;
	const source = {
		base: "https://host/",
		books: async () => {
			reads++;
			return [{ id, title: "sample", folder: "" }];
		},
		text: async () => ({ pages, citations: [11, 22, 33] }),
	};
	const run = (args: object) =>
		execute(
			"quality_hits",
			{ kind: "number", ...args },
			source,
			new AbortController().signal,
		);
	const read = async (args: object) => {
		const r = await run(args);
		assert(r.ok);
		return JSON.parse(r.text);
	};
	assert(!(await run({ layout: "near" })).ok);
	assert.equal(reads, 0);
	const all = await read({});
	assert.deepEqual(await read({ layout: "all" }), all);
	assert.equal(all.total, 5);
	const [first, local, second, other, last] = all.items;
	const joined = await read({ layout: "joined", take: 2 });
	assert.equal(joined.total, 3);
	assert.equal(joined.pages, 2);
	assert.equal(joined.next, 2);
	assert.deepEqual(joined.items, [first, second]);
	const tail = await read({ layout: "joined", skip: 2, take: 2 });
	assert.equal(tail.next, null);
	assert.deepEqual(tail.items, [last]);
	assert.equal(last.record, "https://host/pages/33");
	const independent = await read({ layout: "independent" });
	assert.equal(independent.total, 2);
	assert.equal(independent.pages, 2);
	assert.deepEqual(independent.items, [local, other]);
	assert.equal(local.start, pages[0]?.indexOf("Ｏ ３"));
	assert.equal(second.start, pages[0]?.lastIndexOf("Ｏ"));
});

test("compares both ends of a mismatch across lines", async () => {
	const { qualityHits } = await import("../src/analysis/quality-hits.mts");
	const text = "𠮷㍍ [\r（朝】\n夕』 〔海》";
	const pages = [{ book: "a", page: 1, url: "p", text }];
	const all = qualityHits(pages, "bracket", 0, 8);
	const joined = qualityHits(pages, "bracket", 0, 8, "joined");
	const local = qualityHits(pages, "bracket", 0, 8, "independent");
	assert.equal(all.total, 3);
	assert.deepEqual(joined.items, [all.items[1]]);
	assert.deepEqual(local.items, [all.items[0], all.items[2]]);
	const pair = joined.items[0];
	assert.equal(pair?.opening?.start, text.indexOf("["));
	assert.equal(pair?.opening?.match, "[");
	assert.equal(pair?.match, "』");
	assert.equal(pair?.expected, "]");
	assert.equal(local.items[0]?.opening?.match, "（");
});

test("keeps only page warnings when a line creates a different match", async () => {
	const { qualityHits } = await import("../src/analysis/quality-hits.mts");
	for (const [kind, text, single, joined] of [
		["lookalike", "本\n口ラマ、二\nキロ、㍍\u2028口ナ、ア口マ", ["口"], ["口"]],
		["unreadable", "□ 見出し\n表紙の□後\u2029書き〓□", ["〓"], ["□"]],
		["doubled", "朝。。\n。夕、\r\n　、夜。\t。", ["。\t。"], ["、\r\n　、"]],
		["empty", "\n　\r\n", [null], []],
		["control", "表\u0001\n紙", ["\u0001"], []],
		["direction", "あ\u202e\rい", ["\u202e"], []],
	] as const) {
		const pages = [{ book: "a", page: 1, url: "p", text }];
		const local = qualityHits(pages, kind, 0, 8, "independent");
		const cross = qualityHits(pages, kind, 0, 8, "joined");
		const all = qualityHits(pages, kind, 0, 8);
		assert.deepEqual(
			local.items.map((p) => p.match),
			single,
		);
		assert.deepEqual(
			cross.items.map((p) => p.match),
			joined,
		);
		assert.equal(local.total + cross.total, all.total);
		assert.deepEqual(
			[...local.items, ...cross.items].sort(
				(a, b) => (a.start ?? 0) - (b.start ?? 0),
			),
			all.items,
		);
	}
});

test("reports both warning counts even when a filtered window is empty", async () => {
	const { qualityHits } = await import("../src/analysis/quality-hits.mts");
	const pages = ["1O\n2と1O2", "９\rＯ５", "３〇４", "1\nO2"].map(
		(text, page) => ({ text, page: page + 1, url: "p", book: "a" }),
	);
	const expected = { joined: 3, independent: 2 };
	const all = qualityHits(pages, "number", 0, 1);
	assert(!Object.hasOwn(all, "byLayout"));
	for (const key of ["joined", "independent"] as const) {
		const slice = qualityHits(pages, "number", 3, 1, key);
		assert.equal(slice.total, expected[key]);
		assert.equal(slice.items.length, 0);
		assert.equal(slice.next, null);
		assert.deepEqual(Reflect.get(slice, "byLayout"), expected);
	}
});

test("keeps complete oxide formulas out of number warnings and preserves source positions", async () => {
	const { findings, firstFinding } = await import("../src/recognition.mts");
	const { quality } = await import("../src/analysis/quality.mts");
	const { qualityHits } = await import("../src/analysis/quality-hits.mts");
	const { matches, phrase } = await import("../src/analysis/matches.mts");
	const recognized =
		"酸化物Fe₂O₃と(Al₂O₃+Cr₂O₃)、P₂O₅・Fe₃O₄　57%Al2O3-Fe2O3、Cr2O3/P2O5 Fe3O4";
	assert.equal(findings(recognized).number, 0);
	assert.equal(firstFinding(recognized, "number"), null);
	assert.equal([...matches(recognized, phrase("Fe₃O₄", "verbatim"))].length, 1);
	const uncertain = [
		"Fe3O1",
		"R₃O₄",
		"AO₂O₃",
		"2〇3",
		"Fe3o4",
		"fe3O4",
		"FE3O4",
		"Ｆｅ３Ｏ４",
		"Fe₃O4",
		"P2O₅",
		"XFe2O3",
		"α_Fe2O3",
		"Fe2O3A",
		"Fe₂O₃₂",
		"3Fe2O3",
		"Fe3O4.5",
		"Fe3O4,５",
		"Fe2 O3",
		"Fe₂O\n₃",
		"P\u200b2O5",
	];
	for (const sample of uncertain)
		assert.equal(findings(sample).number, 1, sample);
	const text = `𠮷㍍${recognized}。。2 Ｏ 3とFe₃O₄とFe3O\n1`;
	const pages = [{ book: "a", page: 1, url: "p", text }];
	const first = quality(pages, "number", 0, 1);
	assert.equal(first.counts.number, 2);
	assert.equal(first.counts.doubled, 1);
	assert.equal(first.items[0]?.start, text.indexOf("Ｏ"));
	const all = qualityHits(pages, "number", 0, 8);
	assert.deepEqual(
		all.items.map((p) => [p.start, p.match]),
		[
			[text.indexOf("Ｏ"), "Ｏ"],
			[text.lastIndexOf("O"), "O"],
		],
	);
	assert.deepEqual(
		qualityHits(pages, "number", 0, 8, "independent").items,
		all.items.slice(0, 1),
	);
	assert.deepEqual(
		qualityHits(pages, "number", 0, 8, "joined").items,
		all.items.slice(1),
	);
});
