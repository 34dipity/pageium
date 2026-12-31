import assert from "node:assert/strict";
import { test } from "node:test";

test("checks every direct offset character against the grapheme segmenter", async () => {
	const api = await import("../src/analysis/reading-contexts.mts").catch(
		() => null,
	);
	assert(api);
	const { usesUnitOffsets } = api;
	const { clusters } = await import("../src/analysis/pages.mts");
	assert.equal(typeof usesUnitOffsets, "function");
	const allowed = [];
	for (let code = 0; code < 65536; code++) {
		const char = String.fromCharCode(code);
		if (usesUnitOffsets(char)) allowed.push(char);
	}
	const sample = allowed.join("");
	assert(usesUnitOffsets("窓辺で集う。\n一九五〇年（昭和二十五年）"));
	assert(usesUnitOffsets(sample));
	assert.doesNotMatch(
		sample,
		/[\p{Mark}\p{Grapheme_Extend}\p{Cf}\p{Cs}\p{sc=Hangul}\r]/u,
	);
	for (const { segment } of clusters.segment(
		sample + allowed.reverse().join(""),
	))
		assert.equal(segment.length, 1);
	for (const char of [
		"\u3099",
		"ﾞ",
		"𠮷",
		"\u{E0100}",
		"\r",
		"\u200d",
		"\u1100",
		"\u0308",
	]) {
		assert(!usesUnitOffsets(`本${char}の山`));
	}
});

test("uses direct offsets on plain pages and respects compound graphemes elsewhere", async (t) => {
	const { betweenLetters } = await import(
		"../src/analysis/reading-contexts.mts"
	);
	const { clusters } = await import("../src/analysis/pages.mts");
	assert.equal(typeof betweenLetters, "function");
	const count = t.mock.method(clusters, "segment");
	const sample = "窓辺に集う。\n窓辺集う。";
	const pairs = new Map([["窓辺", new Map([["集う", true]])]]);
	const forms = (s: string) =>
		Array.from(betweenLetters(s, 2, 1, pairs), (e) => [e.form, e.at.start]);
	assert.deepEqual(forms(sample), [
		["に", 2],
		["", 9],
	]);
	assert.equal(count.mock.callCount(), 0);
	for (const prefix of [
		"は\u3099",
		"ｶﾞ",
		"𠮷",
		"人\u{E0100}",
		"\r\n",
		"👩\u200d🔬",
		"\u1100\u1161",
		"a\u0308",
	]) {
		assert.deepEqual(forms(prefix + sample), [
			["に", 2 + prefix.length],
			["", 9 + prefix.length],
		]);
	}
	assert.deepEqual(forms("窓辺に集う\u3099。窓辺に集う\uFE00"), []);
	assert.deepEqual(forms("窓辺に集う。窓辺に集う"), [
		["に", 2],
		["に", 8],
	]);
});

test("locates overlapping literal readings at whole grapheme boundaries", async () => {
	const { aroundReading } = await import(
		"../src/analysis/reading-contexts.mts"
	);
	assert.equal(typeof aroundReading, "function");
	const hits = Array.from(aroundReading("山山山山山", "山山", 1), (h) => h.at);
	assert.deepEqual(hits, [
		{ from: 0, start: 1, end: 3, to: 4 },
		{ from: 1, start: 2, end: 4, to: 5 },
	]);
	assert.deepEqual([...aroundReading("山か\u3099山", "か", 1)], []);
	assert.deepEqual([...aroundReading("山か\u3099山", "が", 1)], []);
	assert.deepEqual(
		[...aroundReading("山が山", "が", 1)].map((x) => x.left),
		["山"],
	);
});

test("keeps readings from separate contexts independent on one page", async () => {
	const { alternatives } = await import("../src/analysis/reading-contexts.mts");
	assert.equal(typeof alternatives, "function");
	const { readings } = await import("../src/analysis/reading-forms.mts");
	const phrases = new Map([
		[
			"海",
			new Map([
				["山", "land"],
				["港", "water"],
			]),
		],
	]);
	const pages = readings(
		[
			{
				book: "a",
				page: 1,
				url: "/",
				text: "海と山",
				original: "海5山。海と山。海と港。海と港。",
			},
		],
		"original",
	);
	const hits = alternatives(
		pages,
		{ reading: "5", width: 1, gap: 1, evidence: "other_pages" },
		phrases,
	);
	assert.deepEqual(
		Array.from(hits, (h) => [h.context, h.form, h.at.start]),
		[
			["water", "と", 9],
			["water", "と", 13],
		],
	);
});

test("counts distinct contexts on the page before filtering by frequency", async () => {
	const api = await import("../src/analysis/reading-alternatives.mts").catch(
		() => null,
	);
	assert(api);
	const page = { book: "x", page: 1, url: "/" };
	const observed = api.observed(
		[
			{ ...page, text: "山5海。山5海。川5海" },
			{ ...page, page: 2, text: "山5海。" },
		],
		"5",
		1,
	);
	assert.equal(observed.pages, 2);
	assert.equal(observed.occurrences, 4);
	assert.equal(observed.contexts, 2);
	const row = observed.pairs.get("山")?.get("海");
	assert.equal(row?.observed.pages, 2);
	assert.equal(row?.observed.count, 3);
	assert.equal(row?.observed.first.page, 1);
});

test("traces a literal reading to alternatives in recurring Japanese phrases", async () => {
	const { execute, definitions } = await import("../src/analysis/dispatch.mts");
	const name = "reading_alternatives",
		book = "e".repeat(64),
		other = "f".repeat(64);
	const data = {
		[book]: {
			pages: [
				"🎐窓辺10集う。窓辺10集う",
				"窓辺に集う。窓辺で集う。窓辺で集う。窓辺で集う。窓辺集う",
				"窓辺に集う",
			],
			citations: [31, 32, 33],
		},
		[other]: { pages: ["窓辺に集う。窓辺集う", "窓辺10集う"] },
	};
	const source = {
		base: "x/",
		books: async () =>
			Object.keys(data).map((id) => ({ id, title: "test", folder: "" })),
		text: async (id: string) => {
			const pageText = data[id];
			assert(Object.hasOwn(data, id) && pageText);
			return pageText;
		},
	};
	const run = async (args: object) => {
		const result = await execute(
			name,
			{ reading: "10", ...args },
			source,
			new AbortController().signal,
		);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	};
	const first = await run({ take: 1 });
	assert(
		definitions.some((t) => t.name === name && t.annotations.readOnlyHint),
	);
	assert.deepEqual(
		[
			first.coverage.selected,
			first.occurrences,
			first.pages,
			first.contexts,
			first.total,
			first.next,
		],
		[5, 3, 2, 1, 2, 1],
	);
	const { left, right, observed, alternative } = first.items[0];
	assert.deepEqual(
		[left, right, observed.form, observed.pages, observed.count],
		["窓辺", "集う", "10", 2, 3],
	);
	assert.deepEqual(
		[alternative.form, alternative.pages, alternative.count],
		["に", 3, 3],
	);
	assert.deepEqual(
		[
			observed.sample.record,
			observed.sample.from,
			observed.sample.start,
			observed.sample.end,
			observed.sample.to,
			observed.sample.match,
		],
		["x/pages/31", 2, 4, 6, 8, "10"],
	);
	assert.deepEqual(
		[
			alternative.sample.record,
			alternative.sample.match,
			alternative.sample.source,
		],
		["x/pages/32", "に", "current"],
	);
	const second = await run({ skip: 1, take: 1 });
	assert.equal(second.next, null);
	const gap = second.items[0].alternative;
	assert.deepEqual(
		[gap.form, gap.count, gap.sample.start, gap.sample.end],
		["", 2, 26, 26],
	);
	assert.equal((await run({ gap: 0 })).items[0].alternative.form, "");
	assert.equal((await run({ books: [book] })).total, 1);
	assert.equal((await run({ minPages: 1 })).items[2].alternative.form, "で");
	assert.equal((await run({ from: 2, through: 2 })).total, 0);
});

test("shares page boundaries when rejecting alternatives from the same page", async (t) => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const { clusters } = await import("../src/analysis/pages.mts");
	const watch = t.mock.method(clusters, "segment");
	const id = "4".repeat(64);
	const both = "窓辺10集う。窓辺10集う。窓辺に集う";
	const source = {
		base: "x/",
		books: async () => [{ id, title: "test", folder: "" }],
		text: async () => ({ pages: ["窓辺10集う", both, "窓辺に集う"] }),
	};
	const result = await execute(
		"reading_alternatives",
		{ reading: "10", minPages: 1 },
		source,
		new AbortController().signal,
	);
	assert(result.ok, result.text);
	const { occurrences, items } = JSON.parse(result.text);
	assert.equal(occurrences, 3);
	assert.equal(items[0].alternative.count, 1);
	assert.equal(items[0].alternative.sample.page, 3);
	assert(watch.mock.calls.filter((c) => c.arguments[0] === both).length <= 2);
});

test("checks access and grapheme boundaries when comparing imported and current readings", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "7".repeat(64);
	let lists = 0,
		reads = 0;
	const source = {
		base: "x/",
		books: async () => {
			lists++;
			return [{ id: book, title: "test", folder: "" }];
		},
		text: async (id: string) => {
			assert.equal(id, book);
			reads++;
			return {
				pages: [
					"港に着いた",
					"ばか\u3099𠮷",
					"は\u3099が𠮷",
					"ばか𠮷",
					"ば 𠮷",
					"ば\n𠮷",
					"ば",
					"𠮷",
					"ば集𠮷\u{E0100}",
					"ばが𠮷",
				],
				originals: { 1: "🎐は\u3099X𠮷" },
			};
		},
	};
	const run = (args: object) =>
		execute("reading_alternatives", args, source, new AbortController().signal);
	for (const invalid of [
		{},
		{ reading: "" },
		{ reading: "\n" },
		{ reading: "a b" },
		{ reading: "a\u200bb" },
		{ reading: "\ud800" },
		{ reading: "123456789" },
		{ reading: "X", width: 0 },
		{ reading: "X", width: 5 },
		{ reading: "X", gap: 5 },
		{ reading: "X", gap: -1 },
		{ reading: "X", minPages: 0 },
		{ reading: "X", source: "both" },
		{ reading: "X", from: 2, through: 1 },
	]) {
		const result = await run(invalid);
		assert(!result.ok);
		assert.match(result.text, /arguments/);
	}
	assert.equal(lists, 0);
	const args = { reading: "X", width: 1, source: "original" };
	assert(!(await run({ ...args, books: ["8".repeat(64)] })).ok);
	assert.equal(reads, 0);
	const current = await run({ ...args, source: "current" });
	assert(current.ok);
	assert.equal(JSON.parse(current.text).occurrences, 0);
	const imported = await run(args);
	assert(imported.ok);
	const out = JSON.parse(imported.text);
	assert.deepEqual(
		[out.total, out.occurrences, out.contexts, out.pages],
		[1, 1, 1, 1],
	);
	const { observed, alternative, left, right } = out.items[0];
	assert.deepEqual(
		[left, right, alternative.form, alternative.count],
		["ば", "𠮷", "が", 3],
	);
	const a = observed.sample,
		b = alternative.sample;
	assert.deepEqual(
		[a.source, a.from, a.start, a.end, a.to, a.match],
		["original", 2, 4, 5, 7, "X"],
	);
	assert.deepEqual(
		[b.source, b.from, b.start, b.end, b.to, b.match],
		["current", 0, 1, 3, 5, "か\u3099"],
	);
	const one = await run({ ...args, minPages: 1 });
	assert.equal(JSON.parse(one.text).total, 2);
	const split = await run({ ...args, reading: "か", from: 2, through: 2 });
	assert.equal(JSON.parse(split.text).occurrences, 0);
	const same = await run({ ...args, reading: "が", minPages: 1 });
	assert.deepEqual(
		JSON.parse(same.text).items.map(
			(r: { alternative: { form: string } }) => r.alternative.form,
		),
		["か"],
	);
});

test("counts evidence on other pages separately for each surrounding phrase", async () => {
	const { execute } = await import("../src/analysis/dispatch.mts");
	const book = "1".repeat(64);
	const source = {
		base: "x/",
		books: async () => [{ id: book, title: "test", folder: "" }],
		text: async (id: string) => {
			assert.equal(id, book);
			return {
				pages: [
					"本のの山。川に橋",
					"本の山。川の橋",
					"本のの山。川の橋。川に橋",
					"本の山。川に橋",
				],
			};
		},
	};
	const run = (args: object) =>
		execute(
			"reading_alternatives",
			{ reading: "の", width: 1, gap: 1, ...args },
			source,
			new AbortController().signal,
		);
	const result = await run({});
	assert(result.ok);
	const out = JSON.parse(result.text);
	const counts = (a: typeof out) =>
		a.items
			.map(
				(r: {
					left: string;
					alternative: {
						form: string;
						count: number;
						pages: number;
						sample: { page: number };
					};
				}) => [
					r.left,
					r.alternative.form,
					r.alternative.pages,
					r.alternative.count,
					r.alternative.sample.page,
				],
			)
			.sort();
	assert.deepEqual(
		counts(out),
		[
			["本", "", 2, 2, 2],
			["の", "", 2, 2, 2],
			["川", "に", 2, 2, 1],
		].sort(),
	);
	assert.equal(out.evidence, "other_pages");
	const self = JSON.parse((await run({ through: 1, minPages: 1 })).text);
	assert.equal(self.total, 0);
	const all = await run({ evidence: "all" });
	assert(all.ok);
	assert.deepEqual(
		counts(JSON.parse(all.text)),
		[
			["本", "", 4, 4, 1],
			["の", "", 4, 4, 1],
			["川", "に", 3, 3, 1],
		].sort(),
	);
	assert(!(await run({ evidence: "book" })).ok);
});
