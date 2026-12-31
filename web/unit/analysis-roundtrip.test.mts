import assert from "node:assert/strict";
import { test } from "node:test";

test("reads both library formats through the command and refreshes each tool call", async () => {
	const { createServer } = await import("node:http");
	const { once } = await import("node:events");
	const { spawn } = await import("node:child_process");
	const { fileURLToPath } = await import("node:url");
	const { gzipSync } = await import("node:zlib");
	const a = "a".repeat(64),
		b = "b".repeat(64);
	let catalog = 0;
	const requests: string[] = [];
	const server = createServer((req, res) => {
		requests.push(`${req.method} ${req.url}`);
		res.setHeader("Content-Type", "application/json");
		if (req.url === "/shelf/api/library") {
			const books = (catalog++ === 0 ? [a, b] : [b]).map((id) => ({
				id,
				title: "Book",
				folder: "",
			}));
			res.end(JSON.stringify({ status: "ready", books }));
		} else if (req.url === `/shelf/api/books/${a}/text`) {
			res.setHeader("Content-Type", "application/gzip");
			res.end(gzipSync(JSON.stringify({ pages: ["炭坑"], version: "test" })));
		} else if (req.url === `/shelf/api/books/${b}/text`) {
			res.end(JSON.stringify({ pages: ["炭\n鉱"], citations: [91] }));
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
		const base = `http://127.0.0.1:${host.port}/shelf/`;
		const command = fileURLToPath(
			new URL("../src/analysis/command.mts", import.meta.url),
		);
		const child = spawn(process.execPath, [command, base, "--mcp"], {
			timeout: 20000,
		});
		let out = "",
			err = "";
		child.stdout.on("data", (c) => {
			out += c;
			if (out.split("\n").length >= 4) child.stdin.end();
		});
		child.stderr.on("data", (c) => {
			err += c;
		});
		const find = {
			tool: "concordance",
			arguments: { query: "炭鉱", mode: "variants" },
		};
		const params = {
			name: "analyze_batch",
			arguments: {
				calls: [
					find,
					{ tool: "read_page", arguments: { book: b, page: 1 } },
					find,
				],
			},
			_meta: {
				"io.modelcontextprotocol/protocolVersion": "2026-07-28",
				"io.modelcontextprotocol/clientCapabilities": {},
			},
		};
		for (const id of [1, 2, 3]) {
			const msg = {
				jsonrpc: "2.0",
				method: "tools/call",
				id,
				params:
					id === 3
						? { ...params, name: find.tool, arguments: find.arguments }
						: params,
			};
			child.stdin.write(`${JSON.stringify(msg)}\n`);
		}

		const [exit] = await once(child, "close");
		assert.equal(exit, 0);
		assert.equal(err, "");
		const [group1, group2, single] = out
			.trim()
			.split("\n")
			.map((line) => JSON.parse(JSON.parse(line).result.content[0].text));
		const first = group1.results,
			second = group2.results;
		assert.deepEqual(second[0].result, single);
		for (const group of [first, second]) {
			assert.deepEqual(group[0], group[2]);
			assert.equal(group[1].result.record, `${base}pages/91`);
			assert.equal(group[1].result.text, group[0].result.hits.at(-1).match);
		}
		assert.equal(first[0].result.total, 2);
		assert.equal(first[0].result.hits[1].match, "炭\n鉱");
		assert.equal(second[0].result.total, 1);
		assert.equal(second[0].result.hits[0].record, `${base}pages/91`);
		assert.deepEqual(requests, [
			"GET /shelf/api/library",
			`GET /shelf/api/books/${a}/text`,
			`GET /shelf/api/books/${b}/text`,
			"GET /shelf/api/library",
			`GET /shelf/api/books/${b}/text`,
			"GET /shelf/api/library",
			`GET /shelf/api/books/${b}/text`,
		]);
	} finally {
		server.close();
		server.closeAllConnections();
	}
});
