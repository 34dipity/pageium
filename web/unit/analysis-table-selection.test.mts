import assert from "node:assert/strict";
import { test } from "node:test";
import { selectRows } from "../src/analysis/table-selection.mts";
import { InputError } from "../src/analysis/tool.mts";

test("cites selected fields across a page break in the supplied order", () => {
	const a = {
		book: "b".repeat(64),
		page: 1,
		separator: "tab",
		source: "original",
		comma: "decimal",
		columns: [3, 2],
		lines: [3, 1],
		nextLines: [1],
	} as const;
	const pages = ["a\t1\t2\n\nc\t9\t8", "計\t10\t10"].map((original, i) => ({
		original,
		page: i + 1,
		book: a.book,
		url: "page",
		text: "edit",
	}));
	const result = selectRows(pages, a);
	assert.deepEqual(
		result.rows.map((r) => [r.page, r.line, r.cells[0]?.text]),
		[
			[1, 3, "8"],
			[1, 1, "2"],
			[2, 1, "10"],
		],
	);
	assert.equal(result.pages[0]?.source, "original");
	assert(!Object.hasOwn(result.pages[0] ?? {}, "text"));
	assert.throws(() => selectRows(pages, { ...a, lines: [4] }), InputError);
	assert.throws(() => selectRows(pages.slice(0, 1), a), /requested page/);
	const [first] = pages;
	assert(first);
	const edited = { ...first, page: 2, original: undefined };
	assert.throws(() => selectRows([first, edited], a), /imported/);
});
