import { once } from "node:events";
import { definitions } from "./dispatch.mts";
import { argumentsFrom } from "./input.mts";
import { Library } from "./library.mts";
import { serve } from "./server.mts";
import { isolate } from "./work.mts";

async function write(line: string) {
	if (!process.stdout.write(`${line}\n`)) await once(process.stdout, "drain");
}

async function main([address, name, ...extra]: string[]) {
	if (address === "--list" && !name) return write(JSON.stringify(definitions));
	if (!address || !name || extra.length) throw new Error();
	const run = isolate(new Library(address));
	if (name === "--mcp") {
		return serve(
			process.stdin,
			(message) => write(JSON.stringify(message)),
			run,
		);
	}
	const args = process.stdin.isTTY ? {} : await argumentsFrom(process.stdin);
	const response = await run(name, args, new AbortController().signal);
	if (response.ok) return write(response.text);
	process.stderr.write(`${response.text}\n`);
	process.exitCode = 1;
}

process.stdout.on("error", () => process.exit(1));
try {
	await main(process.argv.slice(2));
} catch {
	process.stderr.write(
		"Use --list or supply a library URL and a tool name or --mcp. Send valid JSON on standard input.\n",
	);
	process.exitCode = 2;
}
