import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("runs all unit files two at a time and propagates test failures", (t) => {
	const root = mkdtempSync(join(tmpdir(), "pageium checks "));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const dir = join(root, "web", "unit");
	mkdirSync(dir, { recursive: true });
	for (let i = 0; i < 4; i++)
		writeFileSync(
			join(dir, `worker ${i}.test.mts`),
			`
 import { appendFileSync } from "node:fs";
 import { setTimeout } from "node:timers/promises";
 appendFileSync("events","+");
 await setTimeout(150);
 appendFileSync("events","-");
 `,
		);
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	const recipe = fileURLToPath(new URL("../../justfile", import.meta.url));
	const run = () =>
		spawnSync(
			"just",
			["--justfile", recipe, "--working-directory", root, "test-web"],
			{ cwd: root, env, encoding: "utf8", timeout: 20000 },
		);
	const ok = run();
	assert.equal(ok.status, 0, ok.stderr);
	const events = readFileSync(join(root, "events"), "utf8");
	assert.equal(events.length, 8);
	let active = 0;
	for (const event of events) {
		active += event === "+" ? 1 : -1;
		assert(active >= 0 && active <= 2, events);
	}
	assert.equal(active, 0);
	writeFileSync(
		join(dir, "fail.test.mts"),
		'throw new Error("rejected fixture");',
	);
	const failure = run();
	assert.equal(failure.status, 1);
	assert.match(failure.stdout, /rejected fixture/);
});
