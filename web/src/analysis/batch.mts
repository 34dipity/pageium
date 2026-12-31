import { isRecord } from "../prepared-text.mts";
import type { Field } from "./fields.mts";
import { encodeResult } from "./problems.mts";
import { sharedReadings } from "./shared-readings.mts";
import { InputError, type Source, tool } from "./tool.mts";

interface Analysis {
	info: { name: string };
	prepare: (
		input: unknown,
	) => (source: Source, signal: AbortSignal) => Promise<unknown>;
}
interface Call {
	tool: string;
	arguments: Record<string, unknown>;
}
const maxCalls = 6;
export function batch(analyses: readonly Analysis[]) {
	const tools = new Map(analyses.map((t) => [t.info.name, t]));
	const calls: Field<Call[]> = {
		schema: {
			type: "array",
			minItems: 1,
			maxItems: maxCalls,
			items: {
				type: "object",
				properties: {
					tool: { type: "string", enum: [...tools.keys()] },
					arguments: { type: "object" },
				},
				required: ["tool", "arguments"],
				additionalProperties: false,
			},
		},
		accepts: (value): value is Call[] =>
			Array.isArray(value) &&
			value.length > 0 &&
			value.length <= maxCalls &&
			value.every(
				(v: unknown) =>
					isRecord(v) &&
					Object.keys(v).length === 2 &&
					Object.hasOwn(v, "tool") &&
					Object.hasOwn(v, "arguments") &&
					typeof v.tool === "string" &&
					isRecord(v.arguments),
			),
	};
	return tool(
		"analyze_batch",
		"Run one to six independent analyses in order. Supply each tool's arguments as usual. Share book text and limits within the call. A failure returns no results.",
		{ calls },
		async (args, source, signal) => {
			const queries = args.calls.map((call) => {
				const analysis = tools.get(call.tool);
				if (!analysis) throw new InputError();
				return { tool: call.tool, run: analysis.prepare(call.arguments) };
			});
			const library = sharedReadings(source),
				results = [];
			for (const { tool, run } of queries) {
				results.push({ tool, result: await run(library, signal) });
				encodeResult({ results });
			}
			return { results };
		},
	);
}
