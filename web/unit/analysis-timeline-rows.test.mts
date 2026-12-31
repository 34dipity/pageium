import assert from "node:assert/strict";
import { test } from "node:test";

test("anchors chronology labels to both headings within a page", async () => {
	const api = await import("../src/analysis/timeline-rows.mts").catch(
		() => null,
	);
	assert(api);
	const read = (text: string) => [...api.timelineRows(text)];
	const a = "一九五〇(昭二五)",
		b = "月日　地域",
		c = "国外関係事項",
		d = "二・十　作業開始",
		e = "２０２０年（令和二年）";
	const text = ["𠮷", b, d, a, b, "続き。", d, "1・　水道", c, d, e, c, d].join(
		"\r\n",
	);
	const rows = read(text);
	assert.deepEqual(
		rows.map((t) => [t.year, t.section.match, t.label]),
		[
			[1950, b, "二・十"],
			[1950, b, "1・"],
			[1950, c, "二・十"],
			[2020, c, "二・十"],
		],
	);
	for (const row of rows) {
		for (const span of [row.heading, row.section])
			assert.equal(text.slice(span.start, span.end), span.match);
		assert.equal(
			text.slice(row.start, row.end),
			row.day === 10 ? d : "1・　水道",
		);
		assert(row.heading.end < row.section.start && row.section.end < row.start);
	}
	assert.equal(read([a, b, "手紙」公開", d].join("\u2029")).length, 1);
	for (const parts of [
		[a, b, "一九五一(昭一)", d],
		[a, b, "一九五一(昭一）", d],
		[a, b, "一九五一(昭一）", c, d],
		[a, d],
		[a, b, e, d],
		[a, b, "", d],
		[a, b, d, "別の表", d],
		[a, "資料", b, d],
		[a, b, "1930年(昭和五年）", c, d],
	])
		assert.equal(
			read(parts.join("\n")).length,
			parts.includes("別の表") ? 1 : 0,
		);
});
