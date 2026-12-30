import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("keeps locked minimatch copies outside the affected 11.x range", () => {
	const path = new URL("../package-lock.json", import.meta.url);
	const packages: Record<string, { name?: string; version: string }> =
		JSON.parse(readFileSync(path, "utf8")).packages;
	for (const [key, entry] of Object.entries(packages)) {
		if (entry.name !== "minimatch" && !key.endsWith("node_modules/minimatch"))
			continue;
		const [major, minor, patch = 0] = entry.version.split(".").map(Number);
		if (major === 11 && minor === 0)
			assert.ok(patch >= 25, `${key} resolves to ${entry.version}`);
	}
});

test("rejects affected copies of glob and ws in the locked dependency tree", () => {
	const path = new URL("../package-lock.json", import.meta.url);
	const packages: Record<string, { name?: string; version: string }> =
		JSON.parse(readFileSync(path, "utf8")).packages;
	const minimum = new Map<string, [number, number]>([
		["glob@15", [0, 5]],
		["ws@5", [2, 9]],
		["ws@6", [2, 8]],
		["ws@7", [5, 15]],
		["ws@8", [23, 2]],
	]);
	const affected: string[] = [];
	for (const [key, entry] of Object.entries(packages)) {
		const name = entry.name ?? key.split("node_modules/").at(-1);
		if (name !== "glob" && name !== "ws") continue;
		assert.match(entry.version, /^\d+\.\d+\.\d+$/u);
		const [major, minor, patch] = entry.version.split(".").map(Number);
		assert(major !== undefined && minor !== undefined && patch !== undefined);
		const floor = minimum.get(`${name}@${major}`);
		if (
			(name === "glob" &&
				major < 15 &&
				(major > 10 || (major === 10 && minor >= 4))) ||
			(name === "ws" && major < 5) ||
			(floor && (minor < floor[0] || (minor === floor[0] && patch < floor[1])))
		)
			affected.push(`${key}@${entry.version}`);
	}
	assert.deepEqual(affected, []);
});
