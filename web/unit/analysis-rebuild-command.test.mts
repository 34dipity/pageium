import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { openWords } from "../src/analysis/open-words.mts";

test("uses the configured word index after reading the visible books", async () => {
	const dir = mkdtempSync(join(tmpdir(), "pageium-word-command-"));
	const id = "b".repeat(64),
		removed = "f".repeat(64);
	let withdrawn = false;
	const server = createServer((req, res) => {
		res.setHeader("Content-Type", "application/json");
		if (req.url === "/api/library") {
			const books = (withdrawn ? [id] : [removed, id]).map((id) => ({
				id,
				title: "Book",
				folder: "",
			}));
			res.end(JSON.stringify({ status: "ready", books }));
		} else if (req.url === `/api/books/${id}/text`) {
			const pages = ["海。", "海。", withdrawn ? " 空。" : "空。", ""];
			res.end(JSON.stringify({ pages, citations: [1, 2, 3, 4] }));
		} else if (!withdrawn && req.url === `/api/books/${removed}/text`) {
			res.end(JSON.stringify({ pages: ["山。"], citations: [5] }));
		} else {
			res.writeHead(404);
			res.end();
		}
	});
	server.listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const host = server.address();
		assert(host && typeof host === "object");
		const base = `http://127.0.0.1:${host.port}/`;
		const file = fileURLToPath(
			new URL("../src/analysis/index-words.mts", import.meta.url),
		);
		const build = async (out: string, previous = "") => {
			const { stdout, stderr } = await promisify(execFile)(
				process.execPath,
				[file, base, out],
				{
					timeout: 20000,
					env: { ...process.env, PAGEIUM_ANALYSIS_WORDS: previous },
				},
			);
			assert.equal(stderr, "");
			return JSON.parse(stdout);
		};
		const prior = join(dir, "prior.sqlite3"),
			out = join(dir, "current.sqlite3");
		const first = await build(prior);
		const before = readFileSync(prior);
		withdrawn = true;
		const summary = await build(out, prior);
		assert.equal(summary.reused, 1);
		assert.equal(summary.analyzed, 1);
		assert.equal(first.reused, 0);
		assert.equal(first.analyzed, 3);
		assert.deepEqual(
			[
				summary.books,
				summary.distinct,
				summary.pages,
				summary.empty,
				summary.missing,
			],
			[1, 2, 4, 1, 0],
		);
		assert.deepEqual(readFileSync(prior), before);
		const words = openWords(out);
		assert(words);
		try {
			assert.equal(words.get("山。"), undefined);
			assert.equal(words.get("空。"), undefined);
			assert.equal(words.get(" 空。")?.[0]?.start, 1);
			assert.equal(words.get("海。")?.[0]?.surface, "海");
		} finally {
			words.close();
		}
	} finally {
		server.close();
		rmSync(dir, { recursive: true, force: true });
	}
});
