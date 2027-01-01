import assert from "node:assert/strict";
import { test } from "node:test";

test("partitions whole digit runs by Japanese neighbors across one line break", async () => {
	const api = await import("../src/analysis/digit-spans.mts").catch(() => null);
	assert(api);
	const s =
		"🗺️か\u309901は０1字\r\n０１道。𠮷01カ\u3099。井\u{e0100}１\u2028階。あ22い。𠮷1\uFE0F⃣字";
	const hits = Array.from(
		api.digitSpans(s, { neighbors: "all", layout: "all" }),
	);
	assert.deepEqual(
		hits.map((h) => h.pattern),
		["が01は", "は01字", "字01道", "𠮷01ガ", "井\u{e0100}1階", "あ22い"],
	);
	assert.deepEqual(
		hits.map(({ at }) => s.slice(at.from, at.to)),
		[
			"か\u309901は",
			"は０1字",
			"字\r\n０１道",
			"𠮷01カ\u3099",
			"井\u{e0100}１\u2028階",
			"あ22い",
		],
	);
	const subset = Array.from(
		api.digitSpans(s, { neighbors: "other", layout: "all" }),
	);
	assert.deepEqual(subset, hits.slice(1, 5));
	assert.deepEqual(Array.from(api.digitSpans(s, {})), [hits[0], hits[5]]);
	assert.deepEqual(
		Array.from(
			api.digitSpans(s, {
				neighbors: "other",
				digits: "01",
				left: "𠮷",
				right: "カ\u3099",
			}),
		),
		[hits[3]],
	);
	assert.deepEqual(
		Array.from(
			api.digitSpans(
				"字\n01\n階 字01000階 字01a 字 01階 字1\n2階 字１\u2029階 字2階\u0301 あ1か\u3099\u309a",
				{ neighbors: "all", layout: "all" },
			),
		),
		[],
	);
});
