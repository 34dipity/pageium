import assert from "node:assert/strict";
import { test } from "node:test";
import { definitions, execute } from "../src/analysis/dispatch.mts";
import { display, fields, type Layout } from "../src/analysis/table-cells.mts";
import * as rows from "../src/analysis/table-rows.mts";

test("reads separate formats in selection order across shifted columns", () => {
	const text = "𠮷　九、二％　１、２００世帯　２、０００人　４０";
	const selection = {
		separator: "ideographic",
		comma: "standard",
		columnFormats: [
			{ comma: "thousands", suffix: "人" },
			{ comma: "thousands", suffix: "世帯" },
			{ comma: "decimal", suffix: "％" },
		],
	} as const;
	function read(layout: Layout) {
		const { cells } = fields(
			text,
			{ line: 1, start: 0, end: text.length },
			[4, 3, 2, 5, 6],
			layout,
		);
		return cells.map(display);
	}
	const cells = read(selection);
	assert.deepEqual(
		cells.map((c) => c.value),
		["2000", "1200", "9.2", "40", null],
	);
	assert.equal(cells[4]?.kind, "missing");
	for (const c of cells) {
		if (c.start !== null && c.end !== null)
			assert.equal(text.slice(c.start, c.end), c.text);
	}
	assert.deepEqual(
		read({ ...selection, columnFormats: undefined }).map((c) => c.value),
		[null, null, null, "40", null],
	);
	assert("commaStyles" in rows);
	assert.deepEqual(rows.commaStyles, rows.tableScope.comma.schema.enum);
});

test("offers read only ratio checks individually and in batches", () => {
	const def = definitions.find((t) => t.name === "table_ratios");
	assert(def?.annotations.readOnlyHint);
	const batch = definitions.find((t) => t.name === "analyze_batch");
	assert.match(JSON.stringify(batch?.inputSchema), /"table_ratios"/u);
});

test("checks printed rates with shifted columns and separate units", async () => {
	const book = "e".repeat(64);
	const pages = [
		"𠮷　２、０００人　３３０人　一六、五％\r\n甲　８人　１人　一二％",
		"Header\n人数　乙　〇人　一人　〇％\n　丙　三人　　〇％\n　丁　－　八人　〇％\n　戊　２人　１人",
	];
	const source = {
		base: "https://host/",
		books: async () => [{ id: book, title: "B", folder: "" }],
		text: async () => ({ pages, citations: [31, 54] }),
	};
	const options = {
		book,
		ranges: [
			{ page: 1, first: 1, last: 2, firstColumn: 2 },
			{ page: 2, first: 2, last: 5, firstColumn: 3 },
		],
		numerator: 2,
		denominator: 1,
		printed: 3,
		numeratorSuffix: "人",
		denominatorSuffix: "人",
		printedSuffix: "％",
		comma: "thousands",
		printedComma: "decimal",
		scale: 100,
		places: 1,
		rounding: "nearest",
	};
	async function run(extra: object) {
		const result = await execute(
			"table_ratios",
			{ ...options, ...extra },
			source,
			new AbortController().signal,
		);
		assert(result.ok, result.text);
		return JSON.parse(result.text);
	}
	const r = await run({ take: 2 });
	assert.deepEqual(
		[
			r.rows,
			r.matched,
			r.different,
			r.incomplete,
			r.zeroDenominators,
			r.total,
			r.next,
		],
		[6, 1, 1, 4, 1, 6, 2],
	);
	assert.equal(r.pages[1].record, "https://host/pages/54");
	const [first, second] = r.items;
	assert.deepEqual(
		[
			first.page,
			first.line,
			first.denominator.column,
			first.numerator.value,
			first.calculated,
			first.printed.value,
			first.difference,
			first.status,
		],
		[1, 1, 2, "330", "16.5", "16.5", "0", "matched"],
	);
	assert.equal(
		pages[0]?.slice(first.denominator.start, first.denominator.end),
		"２、０００人",
	);
	assert.equal(
		pages[0]?.slice(second.printed.start, second.printed.end),
		"一二％",
	);
	assert.deepEqual([second.status, second.difference], ["different", "0.5"]);
	const rest = await run({ skip: r.next });
	assert.equal(rest.next, null);
	const [zero, blank, dash, missing] = rest.items;
	assert.deepEqual(
		[
			zero.page,
			zero.line,
			zero.denominator.column,
			zero.zeroDenominator,
			zero.calculated,
			zero.difference,
		],
		[2, 2, 3, true, null, null],
	);
	assert.deepEqual(
		[
			blank.numerator.kind,
			dash.denominator.kind,
			missing.printed.kind,
			missing.calculated,
			missing.difference,
		],
		["blank", "dash", "missing", "50", null],
	);
	const issues = await run({ view: "issues", skip: 1, take: 1 });
	assert.deepEqual([issues.total, issues.next, issues.items[0]], [5, 2, zero]);
	assert.equal(
		(await run({ view: "different", places: 0, rounding: "truncate" })).total,
		1,
	);
	assert.equal((await run({ view: "different", places: 0 })).total, 2);
	assert.equal(
		(await run({ view: "incomplete", printedSuffix: "%" })).total,
		6,
	);
});
