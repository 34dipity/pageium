import assert from "node:assert/strict";
import { test } from "node:test";

test("counts a companion name once per sentence and cites both sides of the pair", async () => {
	const api = await import("../src/analysis/name-pairs.mts").catch(() => null);
	assert(api);
	const page = {
		book: "a",
		page: 1,
		url: "u",
		text: "東京、東京に山田太郎と山田太郎。山田太郎は東京へ。大阪。山田太郎\n\n京都。",
	};
	const tail = [
		{ ...page, page: 2, text: "山田太郎" },
		{ ...page, page: 3, text: "東京" },
	];
	const pick = {
		mode: "joined" as const,
		anchor: "山田 太郎",
		min: 1,
		skip: 0,
		take: 8,
	};
	const output = api.paired([page, ...tail], pick);
	assert.deepEqual(
		output.items.map((n) => [n.term, n.count, n.pages, n.books]),
		[["東京", 2, 1, 1]],
	);
	const example = output.items[0];
	assert(example?.anchor);
	assert.equal(example.sample.start, 0);
	assert.equal(example.sample.match, "東京");
	assert.equal(example.anchor.match, "山田太郎");
	assert.equal(example.anchor.start, page.text.indexOf("山田太郎"));
	assert.equal(output.sentences, 4);
	assert.equal(api.paired([page], { ...pick, anchorKind: "place" }).total, 0);
	assert.equal(api.paired([page], { ...pick, kind: "organization" }).total, 0);
	assert.equal(api.paired([page], { ...pick, min: 3 }).total, 0);
	assert.equal(
		api.paired([page], { ...pick, anchor: "東京", anchorRole: "general" })
			.items[0]?.term,
		"山田太郎",
	);
});
