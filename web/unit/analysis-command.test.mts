import assert from "node:assert/strict";
import { test } from "node:test";

test("uses only standard streams and never echoes invalid input or addresses", async () => {
	const { spawnSync } = await import("node:child_process");
	const { fileURLToPath } = await import("node:url");
	const file = fileURLToPath(
		new URL("../src/analysis/command.mts", import.meta.url),
	);
	const run = (args: string[], input = "") =>
		spawnSync(process.execPath, [file, ...args], {
			input,
			encoding: "utf8",
			timeout: 10000,
		});
	const help = run(["--list"]);
	assert.equal(help.status, 0);
	assert.equal(help.stderr, "");
	assert(
		JSON.parse(help.stdout).some(
			(x: { name: string }) => x.name === "concordance",
		),
	);
	const url = "http://127.0.0.1:1";
	const mcp = run(
		[url, "--mcp"],
		'{"jsonrpc":"2.0","method":"ping","id":"ok"}\n',
	);
	assert.equal(mcp.status, 0);
	assert.equal(JSON.parse(mcp.stdout).id, "ok");
	const bad = run(["https://secret@host/", "list_books"]);
	assert(bad.status);
	assert.equal(bad.stdout, "");
	assert(!bad.stderr.includes("secret"));
	const invalid = run([url, "read_page"], "secret");
	assert(invalid.status);
	assert.equal(invalid.stdout, "");
	assert(!invalid.stderr.includes("secret"));
});

test("lists tools through just and propagates failed commands", async () => {
	const { spawnSync } = await import("node:child_process");
	const run = (...args: string[]) =>
		spawnSync("just", ["analyze", ...args], {
			cwd: new URL("../../", import.meta.url),
			input: "{}",
			encoding: "utf8",
			timeout: 10000,
		});
	const info = run("--list");
	assert.equal(info.status, 0);
	assert(
		JSON.parse(info.stdout).some(
			(t: { name: string }) => t.name === "spellings",
		),
	);
	const bad = run("http://localhost:1", "unknown");
	assert(bad.status);
	assert.equal(bad.stdout, "");
	assert(bad.stderr.includes("Unknown tool"));
	const unsafe = run("https://secret@host", "read_page");
	assert(unsafe.status);
	assert(!unsafe.stderr.includes("secret"));
});
