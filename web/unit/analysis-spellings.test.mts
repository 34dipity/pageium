import assert from "node:assert/strict";
import { test } from "node:test";

test("groups observed spellings and cites separate possible recognition errors", async () => {
	const api = await import("../src/analysis/spellings.mts").catch(() => null);
	assert(api);
	const pages = [
		"炭坑 炭\n鉱 炭鉱",
		"炭鉱 炭鉱",
		"サ一バー本体 サーバ本体",
		"サーバー本体",
	].map((text, page) => ({ text, page, book: "a", url: "u" }));
	const mine = api.spellings(pages, "炭鉱", 0, 1);
	assert.equal(mine.next, 1);
	assert.equal(mine.total, 2);
	assert.equal(mine.occurrences, 5);
	assert.equal(mine.forms[0]?.pages, 2);
	assert.equal(mine.forms[0]?.count, 4);
	assert.equal(mine.forms[0]?.sample.match, "炭\n鉱");
	const check = api.spellings(pages, "サーバー本体", 0, 10);
	assert.equal(check.occurrences, 2);
	assert.equal(check.suspectPages, 1);
	assert.equal(check.suspects[0]?.match, "サ一バー本体");
	assert.equal(check.forms.length, 2);
	assert.equal(api.spellings(pages, "「炭鉱」", 0, 10).total, 1);
});
