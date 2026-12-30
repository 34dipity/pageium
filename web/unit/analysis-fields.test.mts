import assert from "node:assert/strict";
import { test } from "node:test";

test("uses the same bounds for published fields and runtime validation", async () => {
	const api = await import("../src/analysis/fields.mts").catch(() => null);
	assert(api);
	const { integer, choice, query, book, books, optional } = api;
	const count = integer(1, 20, 5);
	assert.equal(count.schema.default, 5);
	assert.equal(count.schema.maximum, 20);
	assert(count.accepts(20));
	for (const n of [0, 21, 3.5, "1", null, true]) assert(!count.accepts(n));
	const mode = choice(["line", "sentence"], "line");
	assert(mode.accepts("sentence"));
	assert(!mode.accepts("page"));
	const id = "a".repeat(64);
	assert(book.accepts(id));
	assert(books.accepts([id]));
	for (const value of [[], [id, id], ["xx"], [1], id, null])
		assert(!books.accepts(value));
	assert(!query.accepts(" \n"));
	assert(!query.accepts("a".repeat(121)));
	assert(query.accepts("𠮷"));
	assert(!query.accepts("\ud800"));
	assert(optional(query).accepts(undefined));
	assert(!optional(query).accepts(null));
	assert(!query.accepts(undefined));
});
