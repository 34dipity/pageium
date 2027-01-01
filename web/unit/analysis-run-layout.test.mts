import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../src/analysis/dispatch.mts";

test("text runs filter both views before counting and pagination", async () => {
	let requests = 0;
	const shelf = {
		base: "https://host/",
		books: async () => {
			requests++;
			return [{ id: "c".repeat(64), title: "Book", folder: "" }];
		},
		text: async () => ({
			pages: ["語...7\n00000", "000\n𠮷……❄", "夏・・・・ 51", "字.....2"],
			originals: { 1: "0000000", 2: "冬...　九四" },
			citations: [11, 12, 13, 14],
		}),
	};
	const call = (a: object) =>
		execute("text_runs", { min: 3, ...a }, shelf, new AbortController().signal);
	for (const layout of ["leaders", null, true, {}, 1])
		assert(!(await call({ layout })).ok);
	assert.equal(requests, 0);
	const read = async (fields: object) => {
		const reply = await call(fields);
		assert(reply.ok);
		return JSON.parse(reply.text);
	};
	const plain = await read({});
	assert.deepEqual(plain, await read({ layout: "all" }));
	const leads = await read({ layout: "leader" }),
		rest = await read({ layout: "other" });
	assert.equal(leads.total, 3);
	assert.equal(rest.total, 2);
	assert.equal(leads.characters + rest.characters, plain.characters);
	assert.equal(leads.longest.match, ".....2");
	assert.deepEqual(
		[leads.items[0], ...rest.items, ...leads.items.slice(1)],
		plain.items,
	);
	const args = { layout: "leader", view: "pages", take: 1 };
	const page = await read(args);
	assert.equal(page.items[0].longest.page, 4);
	assert.equal(page.next, 1);
	assert.equal(page.pages, 3);
	const tail = await read({ ...args, skip: 2 });
	assert.equal(tail.items[0].longest.record, "https://host/pages/11");
	assert.equal(tail.items[0].density, 4 / 11);
	assert.equal(tail.next, null);
	assert.deepEqual(tail.longest, leads.longest);
	const original = await read({
		...args,
		source: "original",
		order: "characters",
		skip: 2,
	});
	assert.equal(original.items[0].longest.source, "original");
	assert.equal(original.items[0].longest.page, 2);
	assert.equal(original.items[0].pageCharacters, 7);
	const none = await read({ layout: "other", from: 3 });
	assert.deepEqual(
		[
			none.total,
			none.pages,
			none.books,
			none.characters,
			none.items,
			none.longest,
			none.next,
		],
		[0, 0, 0, 0, [], null, null],
	);
});
