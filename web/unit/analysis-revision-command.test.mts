import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

async function command(
	base: string,
	mcp: boolean,
	name = "revision_candidates",
	args: object = { evidence: "same_book", target: "unreviewed" },
	index?: string,
) {
	const file = fileURLToPath(
		new URL("../src/analysis/command.mts", import.meta.url),
	);
	const options = index
		? [
				"--import",
				new URL("./fixtures/fixed-question-vector.mts", import.meta.url).href,
			]
		: [];
	const job = spawn(
		process.execPath,
		[...options, file, base, mcp ? "--mcp" : name],
		{
			timeout: 20000,
			env: index
				? {
						...process.env,
						PAGEIUM_ANALYSIS_MODEL: "fixture",
						PAGEIUM_ANALYSIS_INDEX: index,
					}
				: process.env,
		},
	);
	let output = "",
		errors = "";
	job.stdout.setEncoding("utf8").on("data", (part) => {
		output += part;
		if (mcp && output.includes("\n")) job.stdin.end();
	});
	job.stderr.on("data", (part) => {
		errors += part;
	});
	if (mcp) {
		const request = {
			jsonrpc: "2.0",
			method: "tools/call",
			id: 1,
			params: {
				name,
				arguments: args,
				_meta: {
					"io.modelcontextprotocol/protocolVersion": "2026-07-28",
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		};
		job.stdin.write(`${JSON.stringify(request)}\n`);
	} else job.stdin.end(JSON.stringify(args));
	const [code] = await once(job, "close");
	assert.equal(code, 0, errors);
	assert.equal(errors, "");
	if (!mcp) return JSON.parse(output);
	const reply = JSON.parse(output);
	assert.equal(reply.id, 1);
	assert(!reply.result.isError);
	return JSON.parse(reply.result.content[0].text);
}

async function withLibrary(
	check: (base: string, a: string, b: string) => Promise<void>,
	additional: string[] = [],
) {
	const a = "a".repeat(64),
		b = "b".repeat(64);
	const books = [a, b].map((id) => ({ id, title: "Book", folder: "" }));
	const input = "今年0海辺",
		fixed = "今年の海辺";
	const data = {
		pages: [
			fixed,
			fixed,
			input,
			"平成三・一　着工",
			"二　開通",
			"ア\n一 ア。ア八\nワー。八スキ",
			...additional,
		],
		originals: { 1: input, 2: input },
	};
	const server = createServer((req, res) => {
		res.setHeader("Content-Type", "application/json");
		switch (req.url) {
			case "/api/library":
				res.end(JSON.stringify({ status: "ready", books }));
				break;
			case `/api/books/${a}/text`:
				res.setHeader("Content-Type", "application/gzip");
				res.end(gzipSync(JSON.stringify({ ...data, version: "test" })));
				break;
			case `/api/books/${b}/text`:
				res.end(
					JSON.stringify({
						...data,
						citations: data.pages.map((_, i) => 41 + i),
					}),
				);
				break;
			default:
				res.writeHead(404).end();
		}
	});
	server.listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert(address && typeof address === "object");
		const base = `http://127.0.0.1:${address.port}/`;
		await check(base, a, b);
	} finally {
		server.close();
		server.closeAllConnections();
	}
}

test("match candidate results from the command and MCP server for both library formats", async () => {
	await withLibrary(async (base, a, b) => {
		const result = await command(base, false);
		assert.deepEqual(await command(base, true), result);
		assert.equal(result.total, 2);
		for (const [i, book] of [a, b].entries()) {
			const { target, sample, pages, output } = result.items[i];
			const url = `${base}#book=${book}&folder=&page=`;
			assert.equal(target.url, `${url}3`);
			assert.equal(sample.url, `${url}1`);
			assert.equal(target.record, i ? `${base}pages/43` : undefined);
			assert.equal(sample.record, i ? `${base}pages/41` : undefined);
			assert.deepEqual([pages, target.match, output], [2, "0", "の"]);
			assert.equal(sample.original.match, target.match);
			assert.equal(sample.current.match, output);
		}
	});
});

test("match era events and year citations from the command and MCP server", async () => {
	await withLibrary(async (base, a, b) => {
		for (const [i, book] of [a, b].entries()) {
			const args = { book, from: 4, through: 5, query: "開通" };
			const result = await command(base, false, "era_timeline", args);
			assert.deepEqual(await command(base, true, "era_timeline", args), result);
			const [hit] = result.items;
			assert.equal(result.total, 1);
			assert.deepEqual([hit.year, hit.month, hit.kind], [3, 2, "carried"]);
			const url = `${base}#book=${book}&folder=&page=`;
			assert.equal(hit.url, `${url}5`);
			assert.equal(hit.record, i ? `${base}pages/45` : undefined);
			assert.equal(hit.yearLabel.url, `${url}4`);
			assert.equal(hit.yearLabel.record, i ? `${base}pages/44` : undefined);
			assert.equal(hit.yearLabel.match, "平成三・一");
		}
	});
});

test("follow a phrase from its group to each match through both entry points", async () => {
	await withLibrary(async (base, a, b) => {
		const args = { view: "groups", spacing: "exclude", evidence: "same_book" };
		const groups = await command(base, false, "revision_candidates", args);
		assert.deepEqual(
			await command(base, true, "revision_candidates", args),
			groups,
		);
		assert.deepEqual([groups.total, groups.groups, groups.pages], [2, 2, 2]);
		for (const [index, book] of [a, b].entries()) {
			const { group, first, matches, pages } = groups.items[index];
			assert.deepEqual(
				[group.book, first.target.book, matches, pages],
				[book, book, 1, 1],
			);
			const query = { ...args, view: "matches", group };
			for (const mcp of [true, false]) {
				const result = await command(base, mcp, "revision_candidates", query);
				assert.deepEqual(result.items, [first]);
				assert.equal(result.next, null);
			}
		}
	});
});

test("match imported text and replacements across both library formats", async () => {
	await withLibrary(async (base, a, b) => {
		const args = {
			imported: "0",
			replacement: "の",
			target: "original",
			view: "groups",
			evidence: "same_book",
			minPages: 1,
			take: 1,
		};
		for (const [skip, book] of [a, b].entries()) {
			const options = { ...args, skip };
			const result = await command(base, false, "revision_candidates", options);
			assert.deepEqual(
				await command(base, true, "revision_candidates", options),
				result,
			);
			assert.deepEqual(
				[result.total, result.groups, result.sameEdit, result.indexed],
				[4, 2, 4, 4],
			);
			assert.equal(result.next, skip ? null : 1);
			assert.deepEqual([result.imported, result.replacement], ["0", "の"]);
			const { group, first } = result.items[0];
			assert.equal(group.book, book);
			const chosen = { ...args, view: "matches", group };
			assert.deepEqual(
				(await command(base, true, "revision_candidates", chosen)).items,
				[first],
			);
		}
	});
});

test("follow a lookalike across lines through the command and MCP server", async () => {
	await withLibrary(async (base, a, b) => {
		const args = { kind: "lookalike", layout: "joined", position: "inline" };
		const result = await command(base, false, "quality_hits", args);
		assert.deepEqual(await command(base, true, "quality_hits", args), result);
		assert.equal(result.total, 2);
		assert.deepEqual(result.byLayout, { independent: 2, joined: 4 });
		assert.deepEqual(result.byPosition, {
			spacedStart: 2,
			unspacedStart: 0,
			inline: 2,
		});
		for (const [i, id] of [a, b].entries()) {
			const hit = result.items[i];
			assert.equal(hit.url, `${base}#book=${id}&folder=&page=6`);
			assert.equal(hit.record, i ? `${base}pages/46` : undefined);
			assert.deepEqual([hit.start, hit.end, hit.match], [7, 8, "八"]);
		}
	});
});

test("matches semantic search with a required phrase through the command and MCP for both library formats", async (t) => {
	const { EmbeddedPages, pageKey } = await import("../src/embedded-pages.mts");
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const root = mkdtempSync(join(tmpdir(), "pageium-transport-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const index = join(root, "index");
	const db = new EmbeddedPages(index, false);
	const fixture = await import("./fixtures/fixed-question-vector.mts").catch(
		() => null,
	);
	assert(fixture);
	const v = fixture.fixedQuestion();
	for (const text of ["今年の海辺", "今年0海辺"]) db.add(pageKey(text), v);
	db.close();
	await withLibrary(async (base, a, b) => {
		const singles = [];
		for (const ranking of ["nearest", "hybrid"]) {
			const search = (mcp: boolean) =>
				command(
					base,
					mcp,
					"semantic_search",
					{ query: "海", contains: "の 海", ranking },
					index,
				);
			const result = await search(false);
			assert.deepEqual(await search(true), result);
			singles.push({ tool: "semantic_search", result });
			assert.deepEqual(result.analysis.matching, { pages: 4, passages: 4 });
			assert.equal(result.total, 4);
			assert.equal(result.hits.length, 4);
			for (const [i, book] of [a, b].entries()) {
				for (const page of [1, 2]) {
					const { context, focus } = result.hits[i * 2 + page - 1];
					assert.deepEqual([context.book, context.page], [book, page]);
					assert.equal(
						context.record,
						i ? `${base}pages/${40 + page}` : undefined,
					);
					assert.deepEqual(focus, { match: "の海", start: 2, end: 4 });
				}
			}
		}
		const miss = {
			tool: "semantic_search",
			arguments: { query: "空", contains: "空" },
		};
		const searches = ["nearest", "hybrid"].map((ranking) => ({
			tool: "semantic_search",
			arguments: { query: "海", contains: "の 海", ranking },
		}));
		const last = {
			tool: "semantic_search",
			arguments: { query: "辺", ranking: "nearest", books: [b], take: 1 },
		};
		const calls = [
			miss,
			...searches,
			{ tool: "quality", arguments: { take: 1 } },
			miss,
			last,
		];
		const batch = (mcp: boolean) =>
			command(base, mcp, "analyze_batch", { calls }, index);
		const reply = await batch(false);
		assert.deepEqual(await batch(true), reply);
		assert.equal(reply.results[0].result.total, 0);
		assert.deepEqual(reply.results.slice(1, 3), singles);
		assert.equal(reply.results[3].tool, "quality");
		assert.deepEqual(reply.results[4], reply.results[0]);
		assert.deepEqual(
			reply.results[5].result,
			await command(base, false, last.tool, last.arguments, index),
		);
	});
});

test("checks wrapped groups and their examples on the command and MCP in both library formats", async () => {
	const raw = "し\u3099\r\n１0か";
	await withLibrary(
		async (base, a, b) => {
			const layout = "wrapped";
			async function compare(name: string, args: object) {
				const call = (mcp: boolean) =>
					command(base, mcp, name, { ...args, layout });
				const result = await call(false);
				assert.deepEqual(result, await call(true));
				return result;
			}
			const digits = await compare("digit_contexts", { digits: "10" });
			assert.deepEqual(
				[digits.total, digits.pages, digits.occurrences],
				[1, 2, 2],
			);
			assert.equal(digits.items[0].pattern, "じ10か");
			const reading = "１0";
			const alternatives = await compare("reading_alternatives", {
				reading,
				width: 1,
			});
			assert.deepEqual(
				[alternatives.total, alternatives.pages, alternatives.occurrences],
				[1, 2, 2],
			);
			const { observed, alternative, left, right } = alternatives.items[0];
			assert.deepEqual([left, right, alternative.form], ["じ", "か", "の"]);
			for (const [item, filter, page, offset] of [
				[observed, {}, 7, 4],
				[alternative, { alternative: "の" }, 8, 1],
			] as const) {
				const examples = await compare("reading_examples", {
					reading,
					left,
					right,
					...filter,
				});
				assert.equal(examples.total, 2);
				assert.deepEqual(examples.items[0], item.sample);
				for (const [i, book] of [a, b].entries()) {
					const sample = examples.items[i];
					assert.deepEqual(
						[sample.book, sample.page, sample.start, sample.match],
						[book, page, offset, item.form],
					);
					assert.equal(
						sample.record,
						i ? `${base}pages/${40 + page}` : undefined,
					);
					const text = page === 7 ? raw : "じのか";
					assert.equal(text.slice(sample.start, sample.end), item.form);
					assert.deepEqual([sample.from, sample.to], [0, text.length]);
				}
			}
		},
		[raw, "じのか"],
	);
});
